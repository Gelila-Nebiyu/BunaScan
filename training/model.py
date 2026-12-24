"""MobileNetV3-Large classifier, plus an exact in-graph Grad-CAM that needs no autograd.

Normalization lives inside the model, so callers pass RGB pixels scaled to [0, 1].
"""
from __future__ import annotations

import torch
import torch.nn as nn
import torch.nn.functional as F
import timm

ARCH = "mobilenetv3_large_100"
MEAN, STD = (0.485, 0.456, 0.406), (0.229, 0.224, 0.225)


def build(num_classes: int, pretrained: bool = True, weights: str | None = None) -> nn.Module:
    """pretrained=True downloads ImageNet weights through timm. `weights` loads a local safetensors
    file of the same weights instead (for machines that cannot reach the Hugging Face Hub)."""
    if weights:
        from safetensors.torch import load_file
        model = timm.create_model(ARCH, pretrained=False, num_classes=1000)
        model.load_state_dict(load_file(weights))
        model.reset_classifier(num_classes)
    else:
        model = timm.create_model(ARCH, pretrained=pretrained, num_classes=num_classes)
    model.set_grad_checkpointing(False)
    return model


class Classifier(nn.Module):
    """x in [0,1], shape (B,3,H,W) -> logits."""

    def __init__(self, backbone: nn.Module):
        super().__init__()
        self.backbone = backbone
        self.register_buffer("mean", torch.tensor(MEAN).view(1, 3, 1, 1))
        self.register_buffer("std", torch.tensor(STD).view(1, 3, 1, 1))

    def features(self, x):
        return self.backbone.forward_features((x - self.mean) / self.std)

    def forward(self, x):
        return self.backbone((x - self.mean) / self.std)


def hardswish_grad(z: torch.Tensor) -> torch.Tensor:
    """d/dz of z * relu6(z + 3) / 6, matching PyTorch's own backward."""
    return torch.where(z < -3, torch.zeros_like(z), torch.where(z <= 3, z / 3 + 0.5, torch.ones_like(z)))


class WithCam(nn.Module):
    """Returns (probabilities, Grad-CAM maps for every class).

    The head is mean-pool -> 1x1 conv -> hardswish -> linear, so the gradient of a class score with
    respect to the last feature map is the same at every position and has a closed form. That makes
    Grad-CAM exactly computable inside the exported graph, which lets it run offline in a browser.
    """

    def __init__(self, clf: Classifier):
        super().__init__()
        self.clf = clf
        b = clf.backbone
        assert isinstance(b.norm_head, nn.Identity), "unexpected head layout"
        self.w1 = nn.Parameter(b.conv_head.weight.detach().flatten(1), requires_grad=False)  # (1280, 960)
        self.b1 = nn.Parameter(b.conv_head.bias.detach(), requires_grad=False)
        self.w2 = nn.Parameter(b.classifier.weight.detach(), requires_grad=False)  # (C, 1280)
        self.b2 = nn.Parameter(b.classifier.bias.detach(), requires_grad=False)

    def forward(self, x):
        f = self.clf.features(x)  # (B, 960, h, w)
        pooled = f.mean(dim=(2, 3))
        z = pooled @ self.w1.t() + self.b1
        logits = F.hardswish(z) @ self.w2.t() + self.b2
        # gradient of each class score w.r.t. the pooled features, then Grad-CAM channel weights
        g = (hardswish_grad(z).unsqueeze(1) * self.w2.unsqueeze(0)) @ self.w1  # (B, C, 960)
        alpha = g / (f.shape[2] * f.shape[3])
        b, k, h, w = f.shape
        cams = torch.relu(torch.matmul(alpha, f.reshape(b, k, h * w))).reshape(b, -1, h, w)
        return F.softmax(logits, dim=1), cams


def gradcam_autograd(clf: Classifier, x: torch.Tensor, cls: int) -> torch.Tensor:
    """Reference Grad-CAM with real autograd, used to check the closed form. -> (B, h, w)"""
    f = clf.features(x)
    f.retain_grad()
    logits = clf.backbone.forward_head(f)
    logits[:, cls].sum().backward()
    alpha = f.grad.mean(dim=(2, 3), keepdim=True)
    return torch.relu((alpha * f).sum(dim=1)).detach()

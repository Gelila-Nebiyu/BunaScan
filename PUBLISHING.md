# Publishing BunaScan to GitHub, step by step (Windows)

Time needed: about 20 minutes. You need a GitHub account (you have `Gelila-Nebiyu`).

## 1. Install the tools (once)
1. **Git:** download from <https://git-scm.com/download/win> and install with the default options.
2. **VS Code:** <https://code.visualstudio.com> (you already have it).
3. Optional, only to run the app on your own computer: **Node.js 22 LTS** from <https://nodejs.org>.

Close and reopen VS Code after installing Git.

## 2. Open the project
1. Unzip the final `bunascan.zip` to a simple path, for example `C:\Users\gelil\Desktop\bunascan`. Make sure that folder contains `README.md`, `training`, `web` and `docs` directly (not another `bunascan` folder inside).
2. In VS Code: **File > Open Folder** and choose that `bunascan` folder.
3. Open the terminal: **Terminal > New Terminal**.

## 3. Optional: try the app on your computer first
```powershell
cd web
npm ci
npm run dev
```
Open the address it prints (usually http://localhost:5173), choose a photo or a sample, and check it works. Stop it with Ctrl+C, then `cd ..` to go back to the project folder.

## 4. Tell Git who you are (once per computer)
```powershell
git config --global user.name "Your Name"
git config --global user.email "your-github-email@example.com"
```
Use the email address of your GitHub account.

## 5. Create the empty repository on GitHub
1. Go to <https://github.com/new>.
2. Repository name: `bunascan` (keep exactly this name, the live-demo link depends on it).
3. Description: `Offline coffee leaf disease detector: PyTorch + Grad-CAM + ONNX in the browser`.
4. Choose **Public**.
5. **Do not** tick "Add a README", ".gitignore" or "license". The project already has them.
6. Click **Create repository**.

## 6. Upload the project
In the VS Code terminal, in the project folder (the one containing README.md):
```powershell
git init
git add .
git commit -m "BunaScan: offline coffee leaf disease detector"
git branch -M main
git remote add origin https://github.com/Gelila-Nebiyu/bunascan.git
git push -u origin main
```
- A sign-in window opens the first time. Sign in with your GitHub account in the browser and approve.
- If you see warnings about "LF will be replaced by CRLF", ignore them.
- If `git commit` says "nothing to commit" or fails, run `git status` and tell me what it prints.

## 7. Switch on the live demo
1. On GitHub, open your `bunascan` repository, then **Settings > Pages**.
2. Under **Build and deployment > Source**, choose **GitHub Actions**.
3. Open the **Actions** tab. A workflow called **Deploy to GitHub Pages** is running (if it didn't start, open it and click **Run workflow**). Wait for the green tick (about 2 minutes).
4. Your app is now at **https://gelila-nebiyu.github.io/bunascan/**. Open it and try a sample photo.

## 8. Test the offline mode on your phone
1. Open the link on your phone with internet on.
2. Wait until the badge in the top right says **Works offline**.
3. Switch on airplane mode, close the page, and open it again. Take or choose a leaf photo. It should still answer.
4. Optional: in the phone browser's menu choose **Add to Home screen** to install it like an app.

## 9. Make the repository look good for recruiters
1. On the repository page click the gear next to **About**:
   - Description: `Offline coffee leaf disease detector with explainable heat maps (PyTorch, ONNX, React)`.
   - Website: tick **Use your GitHub Pages website**.
   - Topics: `machine-learning`, `pytorch`, `computer-vision`, `onnx`, `grad-cam`, `pwa`, `react`, `typescript`, `agriculture`, `ethiopia`.
2. Go to your profile page, click **Customize your pins**, and pin `bunascan` (and `fidelscan`).
3. Check the green **CI** badge at the top of the README shows "passing" (Actions tab).

## 10. Updating later
After you change anything:
```powershell
git add .
git commit -m "Describe what you changed"
git push
```
The live demo rebuilds automatically when files in `web/` change.

## If something goes wrong
- **`git push` says "Repository not found" or asks for a password:** the remote name must match your account and repository exactly. Check with `git remote -v`. Sign in again when the browser window appears.
- **`git push` is rejected ("fetch first"):** you ticked "Add a README" when creating the repository. Easiest fix: delete the repository on GitHub (Settings > Danger Zone) and create it again empty.
- **Actions run is red:** open the failed run and read the last red lines. Send them to me.
- **The live page shows your README instead of the app:** Pages Source must be **GitHub Actions**, not "Deploy from a branch". Change it, then re-run the latest **Deploy to Pages** run.
- **The live page is blank or white:** press `Ctrl + Shift + R` to bypass the old cached copy. The app now shows a short error message instead of a blank page, so if you see one, send that line when you ask for help. Without a message, open the browser console (`F12`, then *Console*) and send the red lines.
- **Capital letters in the address:** the site uses relative links, so `/bunascan/` and `/BunaScan/` both work, and so does renaming the repository. The address shown on the Pages settings screen is the one to share.
- **"Node.js 20 is deprecated" in the Actions log:** a warning about GitHub's own helper steps. It does not stop the deploy.
- **The page says "The model file isn't installed":** `web/public/model/model.onnx` and `model.json` were not uploaded. Run `git status` and check they are listed under `web/public/model/`.

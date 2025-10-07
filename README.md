# Emoji Physics Playground

Click or hold to spawn emojis with physics. Reset clears emojis and audio. Same-emoji collision disappears with a blip.

## Local Dev
- python3 -m http.server 5173 --bind 127.0.0.1

## Deploy to GitHub Pages
1) Create a public repo, e.g., emoji-physics
2) Commands to push:

	git init
	git add .
	git commit -m "Initial commit: Emoji Physics"
	git branch -M main
	git remote add origin https://github.com/<your-username>/emoji-physics.git
	git push -u origin main

3) Settings → Pages: Deploy from a branch, main /(root)

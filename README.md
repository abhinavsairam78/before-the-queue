# Before the Queue

A voice-first rehearsal for a first visit to a hospital information desk. Visitors describe the reason for their visit, check what the app heard, say which documents they have, practise the conversation, and replay a final script. The interface is available in English, Hindi, and Tamil.

## Run

On Windows, open this folder in a PowerShell terminal and run `.\run.cmd` (or double-click `run.cmd`). Then open <http://127.0.0.1:3000> in Chrome or Edge. This uses Python 3 already installed on the development machine. Press Ctrl+C in the terminal to stop the server.

For the hackathon review, run `docker compose up` and open <http://localhost:3000>. The Docker service mounts this directory into Nginx and maps port 3000 to port 80. No API key, `.env`, account, or build step is required. You can also open `index.html` directly, although microphone support may vary outside `localhost`.

Chrome or Edge on `localhost` provides the best chance of browser speech recognition. Browser support, microphone permission, device voices, and installed language packs vary. Every step has a text fallback. Speech synthesis works only when the browser has a suitable voice. Mixed-language recognition is browser-dependent; this prototype does not promise reliable code-switching.

## Demo path

1. Start practising and choose a language.
2. Say or type “I have a referral for the skin doctor.”
3. Confirm the transcript, or correct it to “I have a dermatology referral”.
4. Say or type which documents you have. You can say “none” if unsure.
5. Practise asking the information desk and replay the final script.

You can also choose the blood test example on the first step. The app has no hospital integration. It intentionally avoids counter numbers, routes, appointments, medical advice, and claims about a hospital's current process. Speech processing is provided by the browser and may use the browser vendor's service; no speech data is sent to a server operated by this project. Session text stays in memory and disappears when the page closes.

## Verification

The project uses no package manager or build process. Run `node --check app.js`, `node tests/flow.test.js`, and `python tests/markup_check.py` for the JavaScript, conversation, and markup checks. The GitHub Actions smoke test starts the submitted Docker service and checks the declared port. To verify the actual voice experience, open the app in Chrome or Edge and complete both sample visits with voice input. Correct the referral once, try the text fallback, replay the final line, and check the narrow mobile layout. Docker must be tested on a machine with Docker installed or through the GitHub Actions run before final submission; the development machine used for this project did not have Docker.

## Submission

The competition requires a public GitHub repository, a YouTube demo of no more than three minutes, and a text-readable PDF pitch deck. The optional live link is a small bonus. `DEMO_SCRIPT.md` provides a recording outline. Do not submit until the repository, video, PDF, and Docker smoke test have been checked.

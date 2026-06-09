**CREATIVE MAKING:ART & ARTIFICIAL INTELLIGENCE**

# Nikita Collins - Assessment Submission #

**Inorganic Me**

This folder contains all materials for submission for the Art & AI module.

> A browser-based critical artwork using real-time face classification and a generative language model
> to produce written portraits of its viewers.
> Can a machine tell you who you are?

Built with p5.js, @vladmandic/face-api, and the Groq API.

# RUN CODE HERE TOO: #
https://editor.p5js.org/nxkki3/full/juw5Ka9gR 



## Requirements:

- A modern browser (Chrome recommended)
- A webcam
- A Groq API key (free tier available at https://groq.com)

- Clone the repository
- Add your Groq API key to **sketch.js** where indicated
- Open **index.html** in a live server (e.g. VS Code Live Server extension)
- Allow webcam access when prompted



## File Description:

**index.html:** main HTML structure, layout and interface panels

**sketch.js:** p5.js sketch — webcam capture, face detection loop, canvas rendering and classification overlay

**portrait.js:** Groq API call, system prompt, portrait generation and display logic


**face-api.js**: face-api model weights (loaded locally) 
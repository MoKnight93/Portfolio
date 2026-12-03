# Mohamed Samir | Portfolio

An interactive, comic-book-styled personal portfolio built with plain HTML, CSS and vanilla JavaScript. It presents my career, projects and skills, and adds a few playful extras: a music player, a memory-match game, a hero battle game, a retro TV, hidden collectibles and a contact form with an envelope animation.

---

## Table of Contents

- [Highlights](#highlights)
- [Sections](#sections)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Browser and Device Support](#browser-and-device-support)
- [Credits and Disclaimer](#credits-and-disclaimer)
- [Contact](#contact)

---

## Highlights

- **No build step and no framework.** Three files (`index.html`, `styles.css`, `script.js`) plus an `Assets` folder. Open it and it runs.
- **Content driven by data.** Roles, social links, skills, projects, comics, heroes and more live in plain JavaScript arrays, so updating the portfolio never means touching the markup.
- **Interactive from top to bottom.** Games, a music player, a TV, drag-and-drop and animated transitions.
- **Performance-minded.** Heavy sections and third-party libraries load only when they are needed.
- **Respects user preferences.** Honors `prefers-reduced-motion` and only enables pointer effects on hover-capable devices.

## Sections

| Section | Description |
| --- | --- |
| **Loading screen** | A themed splash screen shown once per browser session, with a minimum and maximum display time. Click to skip. |
| **Hero** | Rotating role titles (MERN Stack Developer, Data Scientist, AI Engineer and more), a social icon row, and a scroll-progress ring that doubles as the section navigator. |
| **Music player** | A floating player with playlist, shuffle, seek and volume controls. |
| **Easter eggs** | Collectibles hidden across the page, with achievement toasts and a completion badge. |
| **Memory game** | "Match My Photos", a card-matching game. |
| **About** | A board-style layout introducing who I am. |
| **Career** | Tabbed view of Experience and Volunteering with a detail panel. |
| **Projects** | Filterable project cards with problem, solution, role, dates, tech stack and links. 11 projects across AI and ML, data analysis and full-stack web development. |
| **Treasure Island** | An illustrated map with clickable treasure and hover hints. |
| **Portfolio TV** | A retro TV with channel up/down, a clock, a date display and a power knob. |
| **Skills** | 11 categories: Languages, Front-End, Back-End, AI & ML, Data Processing & Visualization, Deployment, Version Control, Prototyping, Developer Tools, Operating System and Video Editing. |
| **Comics** | A poster gallery with a full-screen page reader. |
| **Choose Your Squad** | A hero battle game with 32 heroes and 11 team synergies. Pick 1 to 3 heroes per side, with drag-and-drop team building, playback speeds (1×, 2×, 4×) and a skip option. |
| **Memories** | Cards dedicated to people and moments worth remembering. |
| **Contact** | A letter-style form that sends mail via EmailJS, with an envelope animation on success. |
| **Footer** | A walking character with rotating speech bubbles, between two portals. |

## Tech Stack

- **Markup:** HTML5, with SEO, Open Graph, Twitter Card and JSON-LD (`Person`) metadata
- **Styling:** CSS3 (custom properties, grid, flexbox, keyframe animations) and [Bootstrap 5.3.8](https://getbootstrap.com/) for layout utilities and popovers
- **Logic:** Vanilla JavaScript (ES6+), no bundler
- **Email:** [EmailJS](https://www.emailjs.com/) (loaded lazily)
- **Icons:** [Simple Icons](https://simpleicons.org/), [Skill Icons](https://skillicons.dev/), [Go Skill Icons](https://go-skill-icons.vercel.app/) and [Devicon](https://devicon.dev/)
- **Fonts:** Google Fonts (Archivo, Bangers, Barlow Condensed, Dancing Script, Inter, Kalam, Reenie Beanie, Rye, Shantell Sans, Space Mono)
- **Hosting:** GitHub Pages

## Project Structure

```text
Portfolio/
├── index.html        # Page markup and metadata
├── styles.css        # All styles, organized by section
├── script.js         # All behavior and content data, organized by section
└── Assets/
    ├── Audios/       # Music player tracks
    ├── Icons/
    ├── Images/       # Photos, stickers, comics, collectibles, TV channels, etc.
    ├── Pdf/          # CV
    └── Svg/          # Illustrations and decorative graphics
```

## Browser and Device Support

Built for current versions of Chrome, Edge, Firefox and Safari on desktop. Phones (480px and below) show a simplified notice by design. Tablets are supported through responsive breakpoints.

## Credits and Disclaimer

- Designed and developed by **Mohamed Samir** (a.k.a. MoKnight93 / Albert Frankenstein).
- Third-party libraries and icon sets are used under their respective licenses.
- Character names and artwork in the games and comics, music tracks, and collectible images belong to their respective owners. They are included for personal, non-commercial, fan-tribute purposes and are not covered by this repository's license. If you are a rights holder and would like something removed, please get in touch.

## Contact

- **LinkedIn:** [mohamedsamir93](https://www.linkedin.com/in/mohamedsamir93)
- **GitHub:** [MoKnight93](https://github.com/MoKnight93)
- **Telegram:** [@mohamedsamir093](https://t.me/mohamedsamir093)
- **WhatsApp:** [+20 127 296 4500](https://wa.me/+201272964500)
- **Kaggle:** [mohamedsamir093](https://www.kaggle.com/mohamedsamir093)
- **Codeforces:** [AlbertFrankenstein](https://codeforces.com/profile/AlbertFrankenstein)
- **LeetCode:** [MoKnight93](https://leetcode.com/u/MoKnight93/)

---

<p align="center">Built with love, caffeine and a little chaos.</p>

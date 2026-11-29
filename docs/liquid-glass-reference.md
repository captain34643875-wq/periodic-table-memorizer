# Liquid Glass reference used in the UI update

Source: https://gist.github.com/lunamoth/214037015624c5b6bdd1b6fb34ab48d6

The supplied example uses a visual background so that translucent surfaces have something to refract. Its core glass recipe is `backdrop-filter: blur(25px) saturate(180%)`, the Safari-prefixed `-webkit-backdrop-filter`, a low-alpha white `rgba` surface, a thin translucent white border, an inset highlight, and a soft shadow. Its dock adds a lighter nested glass layer, hover lift, and short transitions.

Applied to this app:
- The Vanta Black background remains dominant, with only two soft blue radial light sources behind the mobile app.
- The bottom navigation is the strongest glass surface: lower-alpha black surface, `blur(30px) saturate(1.55)`, thin white border, inset highlights, and active blue state.
- Learning cards, quiz panels, answer choices, and settings controls use lower-strength glass (`blur(18px–24px)`) so the hierarchy remains clear.
- `-webkit-backdrop-filter` is included for Safari; mobile widths reduce select width without causing overflow.
- The previous CSS rule that disabled the background light sources was overridden at the end of the stylesheet.

# Source and deployment artifact map

- Frozen private build source archive SHA-256: `08bd5c36624b7e123e896bed7d0837f55b2444150077a655b443e09d03c3f798`.
- Original version commit identifier: `e9b4598789185ba9296bdf49486fbf24e0a774a1` (identifier only; not a public source link).
- Live app: https://project-cwhoz.vercel.app/.
- Anonymous GET returned HTTP 200 for HTML and both compiled assets. Their SHA-256 digests matched an independent build from the exact original archive:
  - `index.html`: `3801c15e458d37f895ebe4710a478d2a69210320d798ffabdb237d15999ed96c`
  - `assets/index-XYAan2O_.js`: `ece5d7705422a17ba77e8531fe2cd2e89361fc432d50a260ef3b5a8b71205b1a`
  - `assets/index-Bz9mCdUZ.css`: `93602e4897924aa325fdf205b2a00fb03c8ef857b6fe57ebed5ab36602b05b97`

The original frozen archive is not included here. Runtime sources and tests are unchanged. A few documentation files are revised or excluded for privacy; original archived evidence remains private. Historical synthetic provider data preserve their actual payloads and remove only private chat-session locator metadata. The separate manifest lists the candidate source bytes, not an assertion that the sanitized snapshot is bit-identical to the full private archive.

<p align="center">
  <img src=".github/assets/banner.svg" alt="Oh Hell, the classic trick-taking game, online with friends" width="100%">
</p>

<p align="center">
  <img alt="Node" src="https://img.shields.io/badge/node-%E2%89%A518-1f7a4d?style=for-the-badge&logo=node.js&logoColor=white">
  <img alt="WebSockets" src="https://img.shields.io/badge/realtime-websockets-f2b632?style=for-the-badge">
  <img alt="Languages" src="https://img.shields.io/badge/lang-PT%20%7C%20EN-22305c?style=for-the-badge">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-0f4a30?style=for-the-badge">
</p>

<p align="center">
  <b>Bid exactly. Survive the round. Be the last one standing.</b><br>
  A real-time multiplayer take on the Brazilian classic, with a 40-card truco deck, wild trumps and a little chaos.
</p>

---

## ✨ Highlights

| Feature | What you get |
| --- | --- |
| 🃏 **Real-time tables** | 2 to 8 players per room, synced over WebSockets. Rooms can have passwords. |
| 🎨 **12 themed decks** | Each one has its own card art and its own animation when one trump beats another. |
| ⚡ **24 powers** | One personal and one global power per deck. You only get to use one per match. |
| 🤖 **Bots** | Static bots work offline. Claude bots join in when an Anthropic API key is set. |
| 🌍 **PT / EN** | Switch language anytime. Server messages follow each player's language. |
| 📱 **Phone-ready** | Play from any device on the same Wi-Fi. The server prints the LAN address. |

## 🚀 Quick start

```bash
npm install
npm start
```

Open **http://localhost:3000**. On first run the server writes a secret to `.room-key`. Anyone who creates a room needs that key. Joining a room doesn't.

| Variable | What it does |
| --- | --- |
| `PORT` | Server port (default `3000`) |
| `ROOM_KEY` | Room-creation key; overrides `.room-key` |
| `ANTHROPIC_API_KEY` | Turns on Claude bots; without it they play like static bots |

```bash
npm run dev            # restart on file changes
npm run bots -- 3      # 3 test bots join the first open room
```

## 🎴 How to play

> **Deck:** 40 cards (no 8s, 9s or 10s). Strength, weakest → strongest:<br>
> `4 · 5 · 6 · 7 · Q · J · K · A · 2 · 3 · trumps`

1. **Turn-up.** After the deal, one card is turned up. The rank right above it is **trump** for that hand. Between trumps: ♦ < ♠ < ♥ < ♣.
2. **Bid.** Everyone says how many tricks they'll take. The dealer bids last and can't make the total equal the number of cards, so someone always misses.
3. **Play.** The highest card wins the trick. If the top cards tie, they cancel out and the next highest card wins.
4. **Pay up.** Each trick you're off from your bid costs one life. The last player alive wins.

> [!TIP]
> In round 1 you can't see your own card, but you can see everyone else's. Read the table.

## 🎨 Decks & powers

| Deck | Personal power | Global power |
| --- | --- | --- |
| Classic | 🛡️ Iron Hand | 🧹 Clean Slate |
| Neon | 🔋 Recharge | 👾 Glitch |
| Art Deco | 💎 High Stakes | 🎭 Masquerade |
| Ukiyo-e | 🌊 Great Wave | 🌕 Full Moon |
| Tarot | 🎡 Wheel of Fortune | 🃏 The Fool |
| Steampunk | ⏱️ Fast Clock | ⚙️ Extra Gear |
| Norse | 🪓 Berserker Rage | 🔥 Ragnarök |
| Egypt | 🧿 Eye of Horus | 🌑 Eclipse |
| Constellations | ⭐ Guiding Star | 🪐 Alignment |
| Noir | 🎩 Disguise | 🌃 Blackout |
| Poker | 🃏 Jimbo | 😐 Poker Face |
| Terminal | 👁️ Close the World | 📡 Layer 13 |

## 🗂️ Project layout

```text
server/     game rules, rooms, bots and the WebSocket server
public/     client: app, i18n, card skins, deck effects, styles
scripts/    test bots
sounds/     audio served at /sounds
.github/    README assets
```

<p align="center"><sub>Built for game night · MIT License</sub></p>

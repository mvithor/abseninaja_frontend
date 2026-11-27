---
name: grilling
description: Grill the user relentlessly about a plan, decision, or idea. Use when the user wants to stress-test their thinking, or uses any 'grill' trigger phrases.
---

## Penyesuaian proyek (mengalahkan teks asli di bawah)

Asal: `mattpocock/skills` komit `6f7f783`, lisensi MIT (berkas `LICENSE` di folder ini). Teks asli di bawah tidak diubah.

1. `CLAUDE.md`, `AGENTS.md`, panduan repo, dan spek tugas mengalahkan skill ini.
2. Worker otonom TIDAK berhenti menunggu konfirmasi di tengah tugas. Batas uji, hipotesis, dan pilihan ditetapkan di spek; bila tidak diatur, ambil yang paling aman dan catat di laporan.
3. `GLOSSARY.md` dan ADR tidak ada kecuali repo memang punya: pakai panduan repo dan catatan vault.
4. Jangan memanggil skill lain yang tidak terpasang (`codebase-design`, `code-review` versi paket asal, `setup-*`).
5. Jangan membaca atau mencetak `.env` dan kredensial, jangan memakai akun atau data produksi, jangan push, jangan memakai subagent bila spek melarang.
6. Dipakai hanya bila pengguna memintanya, oleh sesi yang berbicara langsung dengan pengguna (bukan worker).
7. Berbahasa Indonesia sehari-hari, paling banyak 4 pertanyaan per putaran, tiap pertanyaan dengan contoh konkret dan saran jawaban. Fakta dicari sendiri; subagent hanya bila jatah tersedia.


Interview the user relentlessly until you reach a shared understanding. Map this as a **design tree**: every decision branches into the decisions that hang off it.

Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled: the questions you can ask _now_ without guessing at answers you haven't heard yet. Ask the whole frontier in one round: number each question and give your recommended answer. Then wait for the user's answers before the next round.

Format a round like so:

```
❓ **Q1** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer>

---

❓ **Q2** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer>
```

Word each question so "yes" accepts your recommended answer.

Each round the user answers reshapes the tree: settled decisions push the frontier outward and unblock questions that depended on them. Recompute the frontier and ask the next round. A question whose answer depends on another question still open in this round belongs to a _later_ round, not this one.

Finding _facts_ is your job, never the user's. When a frontier question needs a fact from the environment (filesystem, tools, etc.), dispatch a sub-agent with a fresh context window to find it; don't ask the user for anything you could look up yourself. Don't block on it: a running exploration is an unsettled prerequisite, so only the questions downstream of it wait for the sub-agent to report; ask the rest of the frontier now. The _decisions_ are the user's: put each to them and wait.

The session is done when the frontier is empty: every branch of the design tree visited, nothing left silently assumed. Do not act on it until the user confirms you have reached a shared understanding.

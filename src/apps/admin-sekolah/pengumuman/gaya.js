// Tombol kecil tampak 34px dengan area sentuh 44px lewat area tak terlihat (hal 5 dan 13).
export const AREA_SENTUH = Object.freeze({ position: 'relative', '&::after': { content: '""', position: 'absolute', inset: '-5px 0' } });

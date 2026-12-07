/**
 * Aturan murni tanda tangan rekap per semester (backend operasional.MD 33.3), tanpa React, MUI, atau axios.
 */

import { JALUR_IDENTITAS } from './identitasSekolah.js';

export const JALUR_POTRET = `${JALUR_IDENTITAS}/potret-semester`;

/** Sengaja tidak berawalan kunci identitas: muat ulang identitas tidak boleh ikut menyentuh daftar ini. */
export const kunciKueriPotret = (userId) => ['potret-semester-identitas', userId];

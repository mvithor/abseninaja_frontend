// Hanya dipakai `vite.config.js` (Node), tidak ikut bundel aplikasi.

import { readdir, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { konfigurasiUnggahSumber } from './konfigurasi.js';

// Penjaga terakhir: apa pun hasil unggah, tidak ada `.map` yang ikut terbit.
function hapusSourceMap() {
  let keluaran;
  return {
    name: 'abseninaja-hapus-sourcemap',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      keluaran = resolve(config.root, config.build.outDir);
    },
    // Berjalan sesudah semua `writeBundle`, jadi sesudah unggahan selesai.
    async closeBundle() {
      const berkas = await readdir(keluaran, { recursive: true }).catch(() => []);
      await Promise.all(berkas.filter((nama) => nama.endsWith('.map')).map((nama) => unlink(join(keluaran, nama))
        // Sudah dihapus pihak lain: tujuannya tercapai. Galat lain tetap menggagalkan build.
        .catch((galat) => { if (galat.code !== 'ENOENT') throw galat; })));
    },
  };
}

/**
 * Tanpa `SENTRY_AUTH_TOKEN`, organisasi, dan proyek: tidak ada source map dan tidak ada plugin.
 * `env` (biasanya `process.env`) ditandai agar CLI Sentry tidak mengirim telemetri.
 */
export function susunUnggahSumber({ env, rilis, pluginSentry, peringatkan = console.warn }) {
  const konfigurasi = konfigurasiUnggahSumber(env);
  if (!konfigurasi.aktif) {
    if (konfigurasi.peringatan) peringatkan(`[sentry] ${konfigurasi.peringatan}`);
    return { sourcemap: false, plugins: [] };
  }

  env.SENTRY_CLI_NO_TELEMETRY = '1';
  let sudahDiperingatkan = false;
  return {
    sourcemap: 'hidden',
    plugins: [
      ...[pluginSentry({
        org: konfigurasi.organisasi,
        project: konfigurasi.proyek,
        authToken: konfigurasi.token,
        telemetry: false,
        release: { name: rilis, inject: false, setCommits: false },
        // Jaringan putus membuat beberapa langkah plugin gagal berurutan; cukup satu peringatan per build.
        errorHandler: (galat) => {
          if (sudahDiperingatkan) return;
          sudahDiperingatkan = true;
          const sebab = String(galat?.message ?? galat).split(konfigurasi.token).join('[token]');
          peringatkan(`[sentry] PERINGATAN: unggah source map gagal, build dilanjutkan tanpa source map di Sentry. Sebab: ${sebab}`);
        },
      })].flat(),
      hapusSourceMap(),
    ],
  };
}

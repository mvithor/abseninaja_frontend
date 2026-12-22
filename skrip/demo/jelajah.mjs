// Menjelajah layar satu akun di peramban: tab, rincian beberapa baris, dialog, saringan tanggal/bulan/pilihan, dan unduhan.
// Semua tulisan sudah dicegat jaringan.mjs, jadi klik di sini tidak pernah mengubah data.

import { MAKS_BARIS, beriKunci, polaJalur, rencanaAksi } from './aksi.mjs';
import { HARI_INI, geserHari } from './varian.mjs';

const DIALOG = '[role="dialog"]:visible, .MuiDrawer-modal:visible .MuiDrawer-paper';
const BATAS_LAYAR_MS = 150_000;
// Penanda memuat aplikasi ini: pemintal lazy, kerangka abu-abu, dan bagian yang menyatakan sibuk.
const SIBUK = '.fallback-spinner, [aria-busy="true"], .MuiCircularProgress-root, .MuiSkeleton-root, span.sk';

/** Dijalankan di peramban: masih ada penanda memuat yang terlihat, atau halaman belum berisi apa pun. */
function sedangMemuat(pemilih) {
  const terlihat = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  if (!document.body?.innerText.trim()) return true;
  return [...document.querySelectorAll(pemilih)].some(terlihat);
}
const tampilan = (t) => `${t.slice(8, 10)}/${t.slice(5, 7)}/${t.slice(0, 4)}`;

/** Dijalankan di peramban: menandai elemen yang bisa diklik pada isi halaman atau pada dialog teratas. */
function pindaiDom(diDialog) {
  const terlihat = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const dialog = [...document.querySelectorAll('[role="dialog"], .MuiDrawer-modal .MuiDrawer-paper')].filter(terlihat);
  // Isi halaman ada di <main> pada kerangka aplikasi; tanpa itu seluruh body, dikurangi kerangka.
  const akar = diDialog ? dialog[dialog.length - 1] : document.querySelector('main, [role="main"]') || document.body;
  if (!akar) return { elemen: [], tautan: [] };
  const KERANGKA = 'nav, header, aside, .MuiDrawer-docked, .MuiAppBar-root, .tsqd-open-btn-container, .tsqd-parent-container';
  const diKerangka = (el) => !diDialog && Boolean(el.closest(KERANGKA));
  document.querySelectorAll('[data-demo-i]').forEach((el) => el.removeAttribute('data-demo-i'));
  const barisSemua = [...akar.querySelectorAll('tbody tr, [role="row"][data-id]')].filter((el) => terlihat(el) && !diKerangka(el));
  const elemen = [];
  const catat = (el, peran, label) => {
    const i = elemen.length;
    el.setAttribute('data-demo-i', String(i));
    const baris = el.closest('tbody tr, [role="row"][data-id]');
    elemen.push({
      i,
      peran,
      label: label.replace(/\s+/g, ' ').trim().slice(0, 80),
      baris: baris ? barisSemua.indexOf(baris) : -1,
      terpilih: el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-pressed') === 'true',
      pilihan: el.hasAttribute('aria-pressed') || el.getAttribute('role') === 'radio',
    });
  };
  const kandidat = akar.querySelectorAll('button, a[href], [role="button"], [role="tab"], [role="menuitem"], [role="radio"]');
  for (const el of kandidat) {
    if (!terlihat(el) || diKerangka(el) || el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
    if (el.closest('.MuiTablePagination-root, .MuiDataGrid-footerContainer, .MuiDataGrid-columnHeaders, thead, .MuiBreadcrumbs-root')) continue;
    if (el.matches('[role="combobox"], [aria-haspopup="listbox"]')) continue;
    const href = el.getAttribute('href') || '';
    if (href && !href.startsWith('/')) continue;
    const label = el.getAttribute('aria-label') || el.getAttribute('title') || el.innerText || el.textContent || '';
    const peran = el.getAttribute('role') === 'tab' ? 'tab' : el.tagName === 'A' ? 'tautan' : 'tombol';
    catat(el, peran, label || href);
  }
  barisSemua.slice(0, 5).forEach((el) => {
    if (!el.hasAttribute('data-demo-i')) catat(el, 'baris', 'baris');
  });
  const tautan = [...akar.querySelectorAll('a[href^="/dashboard/"]')].filter((a) => !diKerangka(a)).map((a) => a.getAttribute('href'));
  return { elemen, tautan };
}

/** Dijalankan di peramban: isian tanggal/bulan dan pilihan pada isi halaman. */
function pindaiSaringan() {
  const terlihat = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const luar = (el) => Boolean(el.closest('nav, header, aside, .MuiDrawer-docked, .MuiAppBar-root, .MuiTablePagination-root, .MuiDataGrid-footerContainer, .tsqd-parent-container'));
  const akar = document.querySelector('main, [role="main"]') || document.body;
  const tanggal = [];
  akar.querySelectorAll('input').forEach((el) => {
    if (!terlihat(el) || luar(el) || el.disabled || el.readOnly) return;
    const jenis = el.type === 'date' ? 'date' : el.type === 'month' ? 'month'
      : /^(\d{2}\/\d{2}\/\d{4}|dd\/mm\/yyyy|hh\/bb\/tttt)$/i.test(el.value || el.placeholder) ? 'teks' : '';
    if (!jenis) return;
    el.setAttribute('data-demo-t', String(tanggal.length));
    tanggal.push({ i: tanggal.length, jenis });
  });
  const asli = [];
  akar.querySelectorAll('select').forEach((el) => {
    if (!terlihat(el) || luar(el) || el.disabled) return;
    el.setAttribute('data-demo-s', String(asli.length));
    asli.push({ i: asli.length, pilihan: [...el.options].map((o) => ({ nilai: o.value, teks: o.textContent })) });
  });
  let gabung = 0;
  akar.querySelectorAll('[role="combobox"]').forEach((el) => {
    if (!terlihat(el) || luar(el) || el.getAttribute('aria-disabled') === 'true' || el.disabled || el.tagName === 'SELECT') return;
    el.setAttribute('data-demo-c', String(gabung));
    gabung += 1;
  });
  return { tanggal, asli, gabung };
}

/** Pilihan yang dicoba: November dan Desember bila daftar berisi bulan, selain itu dua pilihan pertama. */
export function pilihOpsi(teks) {
  const sah = teks.map((t, i) => ({ t: String(t).trim(), i })).filter((o) => o.t && !/^(-+|pilih\b.*)$/i.test(o.t));
  const bulan = sah.filter((o) => /november|desember|2026-1[12]/i.test(o.t));
  return (bulan.length ? bulan.slice(0, 8) : sah.slice(0, 2)).map((o) => o.i);
}

export function buatPenjelajah({ page, asalWeb, jaringan, portals, log, tenggat, tanggal, masukUlang, turunan = () => [] }) {
  const awalan = portals.map((p) => p.path);
  const dikunjungi = new Set();
  const pola = new Map();
  const antrean = [];
  const hasil = [];
  let unduhan = 0;
  let batasLayar = 0;

  page.on('download', (d) => { unduhan += 1; d.cancel().catch(() => {}); });
  page.on('dialog', (d) => d.dismiss().catch(() => {}));

  const habis = () => jaringan.terputus || Date.now() > Math.min(tenggat, batasLayar);
  // Jaringan diam saja tidak cukup: saat mesin sibuk peramban bisa lama mengolah modul tanpa permintaan apa pun.
  const tenang = async (ms) => {
    await jaringan.tunggu(ms);
    let memuat = 0;
    while (memuat < 80 && (await page.evaluate(sedangMemuat, SIBUK).catch(() => true))) {
      await page.waitForTimeout(250);
      memuat += 1;
    }
    // Diam kedua hanya perlu bila tadi masih memuat.
    if (memuat) await jaringan.tunggu(ms);
  };
  const jalurKini = () => {
    const u = new URL(page.url());
    return `${u.pathname}${u.search}`;
  };

  const tuju = async (jalur) => {
    const sebelum = jaringan.jumlahApi;
    await page.goto(`${asalWeb}${jalur}`, { waitUntil: 'load', timeout: 120_000 });
    // Aplikasi selalu memanggil server saat dimuat: sebelum ada jawaban, halamannya belum hidup.
    for (let i = 0; i < 120 && jaringan.jumlahApi === sebelum; i += 1) await page.waitForTimeout(250);
    await tenang(1500);
  };

  const isiUtama = () => page.evaluate(() => (document.querySelector('main, [role="main"]') || document.body).innerText).catch(() => '');

  /**
   * Berpindah tanpa memuat ulang aplikasi (riwayat peramban, dibaca React Router): jauh lebih cepat daripada memuat
   * semua modul lagi. Salah bila halamannya tidak berubah, sehingga pemanggil memuat penuh.
   */
  const pindahDalamAplikasi = async (jalur) => {
    const kini = new URL(page.url());
    if (kini.origin !== asalWeb || !kini.pathname.startsWith('/dashboard/')) return false;
    if (jalurKini() === jalur) return true;
    const lama = await isiUtama();
    await page.evaluate((tujuan) => {
      window.history.pushState({}, '', tujuan);
      window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
    }, jalur);
    await tenang(700);
    return (await isiUtama()) !== lama;
  };

  const buka = async (jalur, { segar = false } = {}) => {
    if (!segar && (await pindahDalamAplikasi(jalur))) return;
    await tuju(jalur);
    if (new URL(page.url()).pathname === '/login' && masukUlang) {
      await masukUlang();
      await tuju(jalur);
    }
  };

  const tambahTautan = (tautan) => {
    for (const t of tautan) {
      const j = t.split('#')[0];
      if (!awalan.some((a) => j === a || j.startsWith(`${a}/`))) continue;
      const p = polaJalur(j);
      if (dikunjungi.has(j) || antrean.some((x) => x.jalur === j) || (pola.get(p) || 0) >= MAKS_BARIS) continue;
      pola.set(p, (pola.get(p) || 0) + 1);
      antrean.push({ jalur: j, judul: `rincian ${p}` });
    }
  };

  const pindai = async (diDialog = false) => {
    const h = await page.evaluate(pindaiDom, diDialog);
    tambahTautan(h.tautan);
    return beriKunci(h.elemen);
  };

  const klik = async (kunci, diDialog = false) => {
    const e = (await pindai(diDialog)).find((x) => x.kunci === kunci);
    if (!e) return false;
    try {
      await page.locator(`[data-demo-i="${e.i}"]`).first().click({ timeout: 3000 });
    } catch {
      return false;
    }
    await tenang(700);
    return true;
  };

  const adaDialog = async () => (await page.locator(DIALOG).count()) > 0;

  const tutupDialog = async () => {
    for (let i = 0; i < 3 && (await adaDialog()); i += 1) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(250);
      if (!(await adaDialog())) return true;
      const tombol = page.locator(DIALOG).last().getByRole('button', { name: /tutup|close|batal|kembali|selesai/i }).first();
      await tombol.click({ timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(250);
    }
    return !(await adaDialog());
  };

  /** Isi dialog atau menu unduhan: tab di dalamnya dan tombol unduh, satu tingkat. */
  const dalamiDialog = async () => {
    const rencana = rencanaAksi(await pindai(true));
    for (const k of [...rencana.tab, ...rencana.unduh, ...rencana.rincian.slice(0, 3)]) {
      if (habis() || !(await adaDialog())) break;
      await klik(k, true);
    }
  };

  const klikMenuUnduh = async () => {
    const butir = page.locator('[role="menu"]:visible [role="menuitem"]');
    const jumlah = Math.min(await butir.count(), 4);
    for (let i = 0; i < jumlah; i += 1) {
      if (i > 0) return; // menu tertutup sesudah satu pilihan; pilihan lain lewat klik ulang tombolnya
      await butir.nth(i).click({ timeout: 2000 }).catch(() => {});
      await tenang(500);
    }
  };

  const dangkal = async () => {
    const rencana = rencanaAksi(await pindai());
    const asal = jalurKini();
    for (const k of [...rencana.tab, ...rencana.pilih, ...rencana.unduh]) {
      if (habis()) break;
      await klik(k);
      if (await adaDialog()) {
        await dalamiDialog();
        await tutupDialog();
      }
      if (jalurKini() !== asal) await buka(asal);
    }
  };

  const setIsian = async (i, jenis, nilai) => {
    const isian = page.locator(`[data-demo-t="${i}"]`);
    const teks = jenis === 'teks' ? tampilan(nilai) : jenis === 'month' ? nilai.slice(0, 7) : nilai;
    try {
      await isian.fill(teks, { timeout: 2000 });
      await isian.press('Tab', { timeout: 2000 });
    } catch {
      return false;
    }
    await tenang(400);
    return true;
  };

  const tekanBerulang = async (nama, kali) => {
    for (let i = 0; i < kali && !habis(); i += 1) {
      const tombol = page.locator(`button[aria-label="${nama}"]:visible`).first();
      if (!(await tombol.count()) || !(await tombol.isEnabled().catch(() => false))) return;
      await tombol.click({ timeout: 2000 }).catch(() => {});
      await tenang(400);
    }
  };

  const saring = async () => {
    let s = await page.evaluate(pindaiSaringan);
    // Pilihan dulu: beberapa layar baru menampilkan data (dan isian tanggal) sesudah kelas dipilih.
    for (let c = 0; c < Math.min(s.gabung, 4) && !habis(); c += 1) {
      await page.evaluate(pindaiSaringan);
      const kotak = page.locator(`[data-demo-c="${c}"]`);
      if (!(await kotak.count())) break;
      await kotak.click({ timeout: 2000 }).catch(() => {});
      await tenang(300);
      const opsi = page.locator('[role="listbox"]:visible [role="option"]');
      const urut = pilihOpsi(await opsi.allInnerTexts().catch(() => []));
      // Pilihan pertama dibiarkan terakhir supaya layar kembali ke keadaan yang umum.
      for (const i of [...urut].reverse()) {
        if (!(await opsi.count())) {
          await kotak.click({ timeout: 2000 }).catch(() => {});
          await page.waitForTimeout(200);
        }
        await opsi.nth(i).click({ timeout: 2000 }).catch(() => {});
        await tenang(400);
      }
      if (await page.locator('[role="listbox"]:visible').count()) await page.keyboard.press('Escape');
    }
    s = await page.evaluate(pindaiSaringan);
    for (const sel of s.asli.slice(0, 4)) {
      for (const i of pilihOpsi(sel.pilihan.map((o) => o.teks || o.nilai))) {
        if (habis()) break;
        await page.locator(`[data-demo-s="${sel.i}"]`).selectOption(sel.pilihan[i].nilai, { timeout: 2000 }).catch(() => {});
        await tenang(400);
      }
    }
    s = await page.evaluate(pindaiSaringan);
    const [a, b] = s.tanggal;
    if (a?.jenis === 'month') {
      for (const bulan of ['2026-11-01', '2026-12-01']) await setIsian(a.i, a.jenis, bulan);
    } else if (a && b) {
      // Akhir rentang diisi dulu saat mundur supaya awal tidak pernah melewati akhir.
      for (const [dari, sampai] of [[geserHari(HARI_INI, -7), HARI_INI], ['2026-12-01', HARI_INI], ['2026-11-01', '2026-11-30']]) {
        if (habis()) break;
        await setIsian(a.i, a.jenis, dari);
        await setIsian(b.i, b.jenis, sampai);
      }
    } else if (a) {
      for (const t of tanggal) {
        if (habis() || !(await setIsian(a.i, a.jenis, t))) break;
        await page.evaluate(pindaiSaringan);
      }
    }
    await tekanBerulang('Hari sebelumnya', 7);
    await tekanBerulang('Bulan sebelumnya', 1);
  };

  /** Rincian satu baris atau kartu: halaman baru, dialog, atau isi yang terbuka di tempat. */
  const cobaRincian = async (kunci, kembali) => {
    const asal = jalurKini();
    const halamanBaru = page.context().waitForEvent('page', { timeout: 1500 }).catch(() => null);
    if (!(await klik(kunci))) return;
    if (await adaDialog()) {
      await dalamiDialog();
      if (!(await tutupDialog())) await kembali();
    } else if (jalurKini() !== asal) {
      // Halaman rincian diantrekan supaya dijelajahi penuh (tab, baris, dialog) sesudah layar ini.
      tambahTautan([jalurKini()]);
      await kembali();
    }
    const lain = await halamanBaru;
    if (lain) {
      await lain.waitForLoadState('load').catch(() => {});
      await tenang(1200);
      const u = new URL(lain.url(), asalWeb);
      tambahTautan([`${u.pathname}${u.search}`]);
      await lain.close().catch(() => {});
    }
  };

  const masalah = async (diminta) => {
    const kini = new URL(page.url()).pathname;
    if (/^\/(404|forbidden|login)\b/.test(kini)) return `dialihkan ke ${kini}`;
    const pesan = await page.locator('.MuiAlert-standardError:visible, .MuiAlert-filledError:visible, .MuiAlert-outlinedError:visible')
      .allInnerTexts().catch(() => []);
    if (pesan.length) return `galat di layar: ${pesan[0].replace(/\s+/g, ' ').slice(0, 120)}`;
    const teks = await page.locator('body').innerText().catch(() => '');
    if (/belum bisa dimuat|gagal memuat|terjadi kesalahan/i.test(teks)) return 'layar memuat pesan galat';
    if (kini !== diminta.split('?')[0].replace(/\/+$/, '')) return `dialihkan ke ${kini}`;
    return '';
  };

  const kunjungiSatu = async ({ jalur, judul }) => {
    batasLayar = Date.now() + BATAS_LAYAR_MS;
    dikunjungi.add(jalur);
    await buka(jalur);
    const awal = await masalah(jalur);
    const rencana = rencanaAksi(await pindai());
    for (const tab of [null, ...rencana.tab]) {
      if (habis()) break;
      const kembali = async () => {
        await buka(jalur);
        if (tab) await klik(tab);
      };
      if (tab) await kembali();
      const di = tab ? rencanaAksi(await pindai()) : rencana;
      for (const k of [...di.rincian, ...di.ubah, di.tambah].filter(Boolean)) {
        if (habis()) break;
        await cobaRincian(k, kembali);
      }
      for (const k of di.unduh) {
        if (habis()) break;
        if (!(await klik(k))) continue;
        await klikMenuUnduh();
        if (await adaDialog()) {
          await dalamiDialog();
          if (!(await tutupDialog())) await kembali();
        }
        if (jalurKini() !== jalur) await kembali();
      }
      for (const k of di.pilih) {
        if (habis()) break;
        await klik(k);
      }
      await saring();
    }
    hasil.push({ jalur, judul, masalah: awal, terpotong: Date.now() > batasLayar });
  };

  const aman = async (tugas, label) => {
    try {
      await tugas();
    } catch (e) {
      log(`  ! ${label}: ${e.message.split('\n')[0]}`);
      hasil.push({ jalur: label, judul: label, masalah: `gagal dijelajahi: ${e.message.split('\n')[0]}` });
      await page.keyboard.press('Escape').catch(() => {});
    }
  };

  return {
    hasil,
    jumlahUnduhan: () => unduhan,
    /** Semua layar menu, lalu rincian yang ditemukan di sepanjang jalan. */
    async jelajahi(layar) {
      antrean.push(...layar.filter((l) => !dikunjungi.has(l.jalur)));
      let n = 0;
      while (antrean.length && Date.now() < tenggat && !jaringan.terputus) {
        const item = antrean.shift();
        if (dikunjungi.has(item.jalur)) continue;
        n += 1;
        log(`  [${n}/${n + antrean.length}] ${item.jalur}`);
        await aman(() => kunjungiSatu(item), item.jalur);
        // Layar turunan didahulukan: alur yang disimulasikan tidak boleh kehabisan waktu.
        antrean.unshift(...turunan().filter((t) => !dikunjungi.has(t.jalur) && !antrean.some((x) => x.jalur === t.jalur)));
      }
      for (const item of antrean) hasil.push({ ...item, masalah: 'tidak dikunjungi: batas waktu peran habis' });
      antrean.length = 0;
    },
    /** Halaman dan tanggal dari daftar cerita. */
    async cerita(daftar) {
      for (const c of daftar) {
        if (jaringan.terputus) break;
        await aman(async () => {
          batasLayar = Date.now() + BATAS_LAYAR_MS;
          log(`  cerita ${c.id}: ${c.jalur} (${c.tanggal})`);
          await buka(c.jalur, { segar: true });
          if (c.tanggal && c.tanggal !== HARI_INI) {
            const { tanggal: isian } = await page.evaluate(pindaiSaringan);
            if (isian.length) {
              for (const s of isian) await setIsian(s.i, s.jenis, c.tanggal);
            } else {
              const selisih = Math.round((Date.parse(HARI_INI) - Date.parse(c.tanggal)) / 86_400_000);
              await tekanBerulang('Hari sebelumnya', Math.min(Math.max(selisih, 0), 60));
            }
          }
          const kendala = await masalah(c.jalur);
          await dangkal();
          hasil.push({ jalur: c.jalur, judul: `cerita ${c.id}`, masalah: kendala });
        }, `cerita ${c.id}`);
      }
    },
  };
}

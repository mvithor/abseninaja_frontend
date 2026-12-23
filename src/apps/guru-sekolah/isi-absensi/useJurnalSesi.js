// Keadaan jurnal satu sasaran (satu jurnal tersimpan, atau jam yang akan dibuatkan): pilihan TP dan kegiatan dari
// server, jurnal tersimpan, draf guru, dan simpan. Draf hanya memuat bidang yang disentuh, dan yang tidak disentuh
// tidak pernah dikirim sebagai perubahan.
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { rekamSesi } from '../../../utils/cacheSesi.js';
import {
  ISIAN_KOSONG, MAKS_TP, badanKirim, badanUbah, berubah, bidangDiubah, daftarTp, isianAwal, periksaIsian, selisihJurnal,
  tpTersimpan, uraiPilihan,
} from './aturanJurnal.js';
import { adalahEndpointBelumAda } from '../../../utils/hasilTidakPasti.js';
import { alasanTanpaIsiBaru } from './aturanJam.js';
import { PESAN_BLOK_DIGANTIKAN, pesanBlokSebagian, raguAkses, uraiGalat } from './galatIsi.js';
import { OPSI_DATA_SESI } from './useAbsensiSesi.js';

const TANPA_KUNCI = () => '';
const JURNAL_BACA = 'Jurnal ini hanya dapat dilihat karena semesternya sudah dikunci.';
const PILIHAN_TERKUNCI = Object.freeze(uraiPilihan(null));
const DIAM = () => {};

const useJurnalSesi = ({
  api, userId, blok, tanggal, jurnalId, jamBaru, aktif, onTersimpan, onSudahAda, alasanKunci = TANPA_KUNCI, onRagu = DIAM,
  onBlokBerubah = DIAM, kunciGanti = '', onDigantikan = DIAM,
}) => {
  const klien = useQueryClient();
  // Guru asal pada blok sebagian jam digantikan: blok sudah dipersempit ke jam sah dan kiriman tanpa `jadwal_ids` blok.
  const blokSebagian = Boolean(blok.gantiSebagian);
  const [simpanan, setSimpanan] = useState(null); // draf beserta sasarannya
  // Isian yang batal terkirim karena jurnalnya ternyata sudah ada: disimpan terpisah sampai guru memutuskan.
  const [tertunda, setTertunda] = useState(null);
  const [selisih, setSelisih] = useState(null);
  // Jam yang disebut server saat menolak, bila lebih sedikit daripada sasaran di layar.
  const [jamServer, setJamServer] = useState(null);
  const [hasil, setHasil] = useState(null);
  const [mengirim, setMengirim] = useState(false);
  const mengirimRef = useRef(false);
  const sasaranBaru = jamBaru.includes(blok.id) ? blok.id : jamBaru[0];
  const kunciDetail = ['guru-isi-jurnal', userId, jurnalId];
  const detail = useQuery({
    ...OPSI_DATA_SESI, queryKey: kunciDetail,
    queryFn: () => api.jurnal(jurnalId, { sesiMasihSama: rekamSesi() }).catch((galat) => {
      if (raguAkses(galat)) onRagu();
      throw galat;
    }),
    enabled: aktif && Boolean(jurnalId),
  });
  // Jurnal tersimpan dapat diubah kecuali server menyatakan semesternya terkunci; selain itu yang dibatasi layar hanya
  // pembuatan jurnal baru.
  const alasanTerkunci = jurnalId && detail.data?.dapat_ubah_jurnal === false ? JURNAL_BACA : '';
  const bacaSaja = kunciGanti || (jurnalId ? alasanTerkunci : alasanTanpaIsiBaru(blok));
  // Draf terikat pada sasarannya. Bila sasaran berganti (mis. jurnalnya ternyata sudah dibuat di tempat lain), draf tidak
  // ikut menempel ke jurnal itu, melainkan menunggu keputusan guru.
  const kunciSasaran = jurnalId ?? `baru:${jamBaru.join()}`;
  // `ikut`: blok berubah sebelum jurnal dibuat; isian mengikuti sasaran baru, yang jamnya disebut sebelum dikirim.
  const milikSasaran = (x) => Boolean(x) && (x.untuk === kunciSasaran || (x.ikut && !jurnalId));
  const draf = milikSasaran(simpanan) ? simpanan.isi : null;
  const lepas = simpanan && !milikSasaran(simpanan) ? simpanan : null;
  const sasaranKirim = jamServer?.untuk === kunciSasaran ? jamServer.ids : jamBaru;
  const belumDipakai = tertunda ?? lepas;
  const setDraf = (ubahan) => setSimpanan((lama) => {
    const sekarang = milikSasaran(lama) ? lama.isi : null;
    const baru = typeof ubahan === 'function' ? ubahan(sekarang) : ubahan;
    if (baru === null) return milikSasaran(lama) ? null : lama;
    return { untuk: kunciSasaran, jam: jamBaru, isi: baru };
  });

  const pilihan = useQuery({
    ...OPSI_DATA_SESI,
    queryKey: ['guru-isi-pilihan', userId, jurnalId ?? sasaranBaru, tanggal],
    queryFn: () => api.pilihan(
      jurnalId ? { jurnal_id: jurnalId } : { jadwal_pelajaran_id: sasaranBaru, tanggal }, { sesiMasihSama: rekamSesi() },
    ).then(uraiPilihan).catch((galat) => {
      // Jurnal baru: 404 dapat berarti penugasan dicabut. Jurnal yang sudah ada juga menjawab 404 bagi bukan pembuat.
      if (!jurnalId && raguAkses(galat)) onRagu();
      throw galat;
    }),
    // Sesi yang digantikan hanya dibaca: pilihan tidak diperlukan, dan server menjawabnya 404.
    enabled: aktif && Boolean(jurnalId ?? sasaranBaru) && !kunciGanti,
  });

  const awal = jurnalId && detail.data ? isianAwal(detail.data) : ISIAN_KOSONG;
  const isi = draf ? { ...awal, ...draf } : awal;
  // Jurnal buatan pengganti: pilihan hanya terbaca pembuatnya (404), tetapi materi dan catatan tetap milik pengampu.
  // Sesi digantikan diperlakukan sama tanpa memintanya; pilihan yang sudah terbaca sebelumnya tetap dipakai.
  const tanpaPilihan = Boolean(kunciGanti) && !pilihan.data;
  const pilihanTerkunci = tanpaPilihan
    || Boolean(jurnalId && pilihan.error?.response?.status === 404 && !adalahEndpointBelumAda(pilihan.error));
  const dataPilihan = pilihanTerkunci ? PILIHAN_TERKUNCI : pilihan.data;
  const bolehPilihan = !bacaSaja && !pilihanTerkunci && (!jurnalId || detail.data?.dapat_ubah_pilihan !== false);
  const kotor = belumDipakai !== null || (draf !== null && berubah(awal, isi));
  const tersedia = daftarTp(dataPilihan);
  // TP tersimpan yang sudah tidak ada di struktur tetap tampil (salinan teksnya) dan boleh dihapus.
  const tpBasi = tpTersimpan(detail.data).filter((t) => isi.tp.includes(t.id) && !tersedia.some((x) => x.id === t.id));
  // Jurnal yang terbuka harus jurnal jam yang tadi ditulis, bukan jurnal jam lain pada blok yang sama. Untuk jurnal baru,
  // hanya sasaran yang menyempit dari yang tadi (bukan sesudah 409: di sana jurnalnya sudah ada).
  const cocok = jurnalId
    ? Boolean(detail.data) && (!detail.data.jadwal_pelajaran_id || Boolean(belumDipakai?.jam.includes(detail.data.jadwal_pelajaran_id)))
    : !tertunda && jamBaru.length > 0 && jamBaru.every((id) => belumDipakai?.jam.includes(id));
  const tertundaBoleh = Boolean(belumDipakai) && !bacaSaja && cocok;
  // Server menulis TP dan kegiatan ke semua jurnal dari kiriman yang sama, juga jam yang tidak ada di layar.
  const ubahanSiap = jurnalId && dataPilihan ? badanUbah(dataPilihan, awal, isi, { bolehPilihan }) : {};
  const pilihanDiubah = ['tp_ref', 'kegiatan', 'kegiatan_lainnya'].some((bidang) => bidang in ubahanSiap);

  const ubah = (perubahan) => {
    if (mengirimRef.current || bacaSaja) return;
    setHasil(null);
    // Mengetik pada sasaran baru tidak menimpa isian sasaran lama yang belum diputuskan.
    if (lepas) setTertunda((lama) => lama ?? { isi: lepas.isi, jam: lepas.jam });
    setDraf((lama) => bidangDiubah(awal, { ...lama, ...perubahan }));
  };
  const alih = (bidang, nilai) => ubah({ [bidang]: isi[bidang].includes(nilai) ? isi[bidang].filter((x) => x !== nilai) : [...isi[bidang], nilai] });
  const alihTp = (id) => {
    if (!isi.tp.includes(id) && isi.tp.length >= (dataPilihan?.maksTp ?? MAKS_TP)) return;
    alih('tp', id);
  };

  const tolak = (pesan) => setHasil({ jenis: 'galat', pesan });

  const kirimUbah = async (badan, konfig, masihSah) => {
    // Selalu dibaca ulang: bidang yang sudah diubah di tempat lain tidak ditimpa tanpa persetujuan.
    const server = await api.jurnal(jurnalId, konfig);
    if (!masihSah()) return;
    // Semester dikunci sesudah layar dibuka: tidak dikirim, draf tetap tampil.
    if (server?.dapat_ubah_jurnal === false) {
      klien.setQueryData(kunciDetail, server);
      setSelisih(null);
      tolak('Isian yang belum dikirim tidak disimpan; salin bila perlu.');
      return;
    }
    const berbeda = selisihJurnal(awal, isianAwal(server), isi, badan);
    if (berbeda.length) {
      klien.setQueryData(kunciDetail, server);
      setSelisih(berbeda);
      setHasil({ jenis: 'info', pesan: 'Jurnal ini sudah diubah di tempat lain, jadi belum ada yang dikirim. Ketuk Ganti dan simpan untuk menggantinya, atau batalkan perubahan.' });
      return;
    }
    // `versi` dari bacaan barusan: perubahan di sela baca dan tulis ditolak server. Server lama tidak mengirimnya.
    try {
      await api.ubahJurnal(jurnalId, { ...badan, ...(server?.versi ? { versi: server.versi } : {}) }, konfig);
    } catch (galat) {
      if (uraiGalat(galat).jenis !== 'jurnal_usang' || !masihSah()) throw galat;
      const kini = await api.jurnal(jurnalId, konfig);
      if (!masihSah()) return;
      const lain = selisihJurnal(awal, isianAwal(kini), isi, badan);
      klien.setQueryData(kunciDetail, kini);
      setSelisih(lain.length ? lain : null);
      setHasil({ jenis: 'info', pesan: 'Jurnal ini sudah diubah di tempat lain, jadi belum ada yang dikirim. Periksa dulu, lalu simpan lagi bila tetap akan diganti.' });
      return;
    }
    if (!masihSah()) return;
    setSelisih(null);
    const muatUlang = await detail.refetch();
    if (!masihSah()) return;
    if (muatUlang?.isError) {
      setHasil({ jenis: 'info', pesan: 'Jurnal terkirim ke server, tetapi belum bisa dimuat ulang.' });
      return;
    }
    setDraf(null);
    setHasil({ jenis: 'berhasil', pesan: 'Jurnal tersimpan.' });
  };

  const kirimBaru = async (badan, konfig, masihSah) => {
    const r = await api.kirimJurnal({
      jadwal_pelajaran_id: sasaranBaru, apply_block: jamBaru.length === blok.jadwal_ids.length, tanggal, ...badan,
      ...(!blokSebagian && jamBaru.length === blok.jadwal_ids.length ? { jadwal_ids: sasaranKirim } : {}),
    }, konfig);
    if (!masihSah()) return;
    setDraf(null);
    onTersimpan(r?.data ?? []);
    setHasil({ jenis: 'berhasil', pesan: 'Jurnal tersimpan.' });
  };

  const tangani = async (galat, sahKirim = String(blok.jadwal_ids)) => {
    const g = uraiGalat(galat);
    if (g.jenis === 'digantikan') {
      // Ketikan tetap tampil (tidak dapat dikirim) supaya masih dapat disalin.
      onDigantikan(g.pesan, sahKirim);
      onBlokBerubah();
      setSelisih(null);
      if (jurnalId) await detail.refetch();
      setHasil({ jenis: 'galat', pesan: g.pesan, digantikan: true, sahKirim });
      return;
    }
    if (g.jenis === 'jurnal_ada') {
      // Sudah tersimpan (kiriman sebelumnya atau dari ponsel): formulir membuka yang tersimpan, isian tadi ditaruh terpisah.
      setTertunda({ isi: draf ?? {}, jam: jamBaru });
      setDraf(null);
      setHasil({ jenis: 'info', pesan: 'Jurnal jam ini sudah tersimpan, jadi isian tadi belum dikirim.' });
      onSudahAda(jamBaru);
      return;
    }
    if (raguAkses(galat)) onRagu();
    if (g.jenis === 'blok_berubah') {
      const menyempit = g.jadwalIds.length > 0 && g.jadwalIds.every((id) => jamBaru.includes(id));
      setJamServer(menyempit ? { untuk: kunciSasaran, ids: g.jadwalIds } : null);
      setSimpanan((lama) => lama && { ...lama, ikut: true });
      onBlokBerubah();
    }
    if (g.kode === 'BLOK_LAMA_AMBIGU') {
      // Pilihan jurnal lama tidak dapat diubah: kembali ke yang tersimpan, draf materi dan catatan dipertahankan.
      const teksSaja = (bidang) => bidang === 'materi' || bidang === 'catatan';
      setDraf((lama) => lama && Object.fromEntries(Object.entries(lama).filter(([bidang]) => teksSaja(bidang))));
      setSelisih((lama) => (lama?.some(teksSaja) ? lama.filter(teksSaja) : null));
      const lanjut = Object.keys(draf ?? {}).some(teksSaja) ? ' Isian materi dan catatan masih ada; ketuk Simpan perubahan untuk menyimpannya.' : '';
      setHasil({ jenis: 'galat', pesan: `${g.pesan}${lanjut}` });
      return;
    }
    if (g.jenis === 'pilihan') {
      const baru = (await pilihan.refetch())?.data;
      if (baru) setDraf((lama) => (lama?.tp ? { ...lama, tp: lama.tp.filter((id) => daftarTp(baru).some((t) => t.id === id)) } : lama));
    }
    setHasil({ jenis: 'galat', pesan: g.pesan, detik: g.detik, belumAda: g.jenis === 'belum_ada', akses: g.jenis === 'akses', blokBerubah: g.jenis === 'blok_berubah', sahKirim });
  };

  // 409 BLOK_BERUBAH karena sebagian jam digantikan: sesinya kini hanya baca. Ketikan tetap tampil (terkunci), tetapi pesannya
  // tidak lagi mengajak menyimpan.
  const blokBerubahHasil = Boolean(hasil?.blokBerubah);
  useEffect(() => {
    if (kunciGanti && blokBerubahHasil) setHasil({ jenis: 'galat', pesan: PESAN_BLOK_DIGANTIKAN.jurnal });
  }, [kunciGanti, blokBerubahHasil]);

  // Blok sebagian: sesudah 409 BLOK_BERUBAH atau SESI_DIGANTIKAN dan jadwal dimuat ulang masih ada jam sah (tidak lagi
  // terkunci), isian yang belum tersimpan dibuang dan pesannya netral. Kiriman berikutnya baru, tanpa `jadwal_ids` blok.
  // Menunggu sampai jadwal benar-benar berubah dari potret saat kirim: ketikan tidak dibuang sebelum jadwal baru tiba.
  const perubahanBlok = Boolean(hasil?.blokBerubah || hasil?.digantikan);
  const sahKini = String(blok.jadwal_ids);
  useEffect(() => {
    if (!blokSebagian || !perubahanBlok || kunciGanti || hasil?.sahKirim === sahKini) return;
    setSimpanan(null);
    setTertunda(null);
    setJamServer(null);
    setSelisih(null);
    // Kiriman jurnal satu permintaan (atomik): tidak ada yang tersimpan pada 409. Tanpa sasaran jurnal tersisa, pesan tidak
    // menjanjikan formulir.
    setHasil({ jenis: 'galat', pesan: pesanBlokSebagian('jurnal', { formulir: Boolean(jurnalId || jamBaru.length) }) });
    // Nilai lain dibaca saat efek berjalan; perubahannya sendiri tidak boleh mengulang pesan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blokSebagian, perubahanBlok, kunciGanti, sahKini]);

  const simpan = async () => {
    if (mengirimRef.current) return;
    const kunciTulis = alasanKunci() || bacaSaja;
    if (kunciTulis) { tolak(kunciTulis); return; }
    if (belumDipakai) { tolak('Putuskan dulu isian yang belum dikirim: pakai atau buang.'); return; }
    if (!jurnalId && !sasaranBaru) { tolak('Jurnal sesi ini tidak dapat diisi dari web.'); return; }
    const salah = periksaIsian(dataPilihan, isi, { ubah: Boolean(jurnalId) });
    if (salah) { tolak(salah); return; }
    if (jurnalId && bolehPilihan && awal.kegiatan.length > 0 && isi.kegiatan.length === 0) {
      tolak('Kegiatan pembelajaran yang sudah tersimpan tidak dapat dikosongkan dari web. Pilih paling sedikit satu kegiatan, atau batalkan perubahan.');
      return;
    }
    if (jurnalId && bolehPilihan && draf?.tp && tpBasi.length > 0) {
      tolak('Tujuan pembelajaran yang tidak lagi ada di daftar akan ikut terhapus bila pilihan diubah. Lepas dulu yang bertanda itu bila memang diganti, atau batalkan perubahan.');
      return;
    }
    const badan = jurnalId ? badanUbah(dataPilihan, awal, isi, { bolehPilihan }) : badanKirim(dataPilihan, isi);
    if (jurnalId && Object.keys(badan).length === 0) { setHasil({ jenis: 'info', pesan: 'Tidak ada perubahan untuk disimpan.' }); return; }
    mengirimRef.current = true;
    setMengirim(true);
    setHasil(null);
    const masihSah = rekamSesi();
    const konfig = { sesiMasihSama: masihSah };
    // Susunan jam sah dipotret saat permintaan tulis dimulai (lihat `jalankan` pada useAbsensiSesi).
    const sahKirim = String(blok.jadwal_ids);
    try {
      await (jurnalId ? kirimUbah(badan, konfig, masihSah) : kirimBaru(badan, konfig, masihSah));
    } catch (galat) {
      if (masihSah()) await tangani(galat, sahKirim);
    } finally {
      mengirimRef.current = false;
      setMengirim(false);
    }
  };

  const pakaiTertunda = () => {
    if (mengirimRef.current || !tertundaBoleh) return;
    const pakai = { ...belumDipakai.isi };
    if (!bolehPilihan) {
      delete pakai.tp;
      delete pakai.kegiatan;
      delete pakai.lainnya;
    }
    setSimpanan({ untuk: kunciSasaran, jam: jamBaru, isi: bidangDiubah(awal, pakai) });
    setTertunda(null);
    setHasil(null);
  };

  return {
    // `refetch` melewati `enabled`, jadi tombol muat ulang juga tidak boleh memintanya saat digantikan.
    pilihan: pilihanTerkunci
      ? { ...pilihan, data: dataPilihan, error: null, isError: false, ...(kunciGanti ? { refetch: DIAM } : {}) }
      : pilihan,
    pilihanTerkunci, detail, awal, isi, kotor, mengirim, hasil, selisih, bacaSaja, alasanTerkunci, bolehPilihan, pilihanDiubah, tpBasi,
    tertunda: belumDipakai?.isi ?? null, tertundaBoleh, sasaranKirim,
    siap: Boolean(dataPilihan && (!jurnalId || detail.data)),
    ubah, alihTp, alihKegiatan: (kode) => alih('kegiatan', kode), simpan, pakaiTertunda,
    /** Sesi ternyata digantikan menurut jalur absensi: jurnal tersimpan dibaca ulang. */
    muatUlang: () => { if (jurnalId && detail.data) detail.refetch(); },
    buangTertunda: () => {
      if (mengirimRef.current) return;
      setTertunda(null);
      if (lepas) setSimpanan(null);
      setHasil(null);
    },
    batalkan: () => { if (!mengirimRef.current) { setDraf(null); setSelisih(null); setHasil(null); } },
  };
};

export default useJurnalSesi;

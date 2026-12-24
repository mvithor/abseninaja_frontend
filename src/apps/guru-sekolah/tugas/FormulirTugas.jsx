// Formulir tugas: baru (satu atau beberapa kelas), ubah draf, dan ubah tugas terbit (hanya bidang yang masih boleh).
// Isian hanya di memori; meninggalkan halaman dengan isian yang belum dikirim dimintai konfirmasi.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQueryClient } from '@tanstack/react-query';
import TombolTanggal from 'src/components/forms/pemilih/TombolTanggal';
import KartuGuru from 'src/apps/guru-sekolah/desain/KartuGuru';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import useTahanPergi from 'src/apps/guru-sekolah/isi-absensi/useTahanPergi';
import { rekamSesi } from 'src/utils/cacheSesi';
import { kirimUnggah } from 'src/utils/unggah';
import { formatUkuranBerkas } from 'src/utils/berkas';
import PemakaianPenilaian from '../penilaian-bersama/PemakaianPenilaian';
import DialogTinggalkan from '../penilaian-bersama/DialogTinggalkan';
import usePilihanTp from '../penilaian-bersama/usePilihanTp';
import { PEMAKAIAN_AWAL, pemakaianLengkap } from '../penilaian-bersama/aturanPemakaian.js';
import { jalurLampiran } from '../penilaian-bersama/apiPenilaian.js';
import { uraiGalatNilai } from '../penilaian-bersama/galatPenilaian.js';
import {
  badanIsi, badanUbah, badanBuat, JENIS_SOAL, KATEGORI_TUGAS, MODE_PENGUMPULAN, periksaTugas, sasaranAkhir, SIFAT_TUGAS,
  wajibMuridTertentu,
} from './aturanTugas.js';
import { gabungPilihan, periksaBerkas, TIPE_DITERIMA } from './aturanBerkas.js';
import {
  keadaanKelas, keteranganBerkas, kirimSatuKelas, kirimSemua, kunciBaru, perluDilihat,
} from './kirimKelas.js';
import BerkasGuru from './BerkasGuru';
import PilihMurid from './PilihMurid';
import HasilKirim from './HasilKirim';

const unggah = (tugasId, berkas) => {
  const data = new FormData();
  berkas.forEach((b) => data.append('files', b));
  return kirimUnggah({ metode: 'post', url: jalurLampiran(tugasId), data });
};

const Bidang = ({ label, galat, ket, children, lebar = false }) => (
  <label className={`tg-bidang${lebar ? ' tg-penuh' : ''}`}>
    <span>{label}</span>
    {children}
    {ket && <small>{ket}</small>}
    {galat && <small className="tg-galat" role="alert">{galat}</small>}
  </label>
);
Bidang.propTypes = {
  label: PropTypes.string.isRequired, galat: PropTypes.string, ket: PropTypes.string, children: PropTypes.node.isRequired,
  lebar: PropTypes.bool,
};

const Pilihan = ({ nilai, onUbah, daftar, mati, galat }) => (
  <select className="sel" value={nilai} disabled={mati} aria-invalid={galat || undefined} onChange={(e) => onUbah(e.target.value)}>
    {daftar.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
  </select>
);
Pilihan.propTypes = {
  nilai: PropTypes.string.isRequired, onUbah: PropTypes.func.isRequired, daftar: PropTypes.array.isRequired, mati: PropTypes.bool,
  galat: PropTypes.bool,
};

const FormulirTugas = ({ api, userId, hariIni, awal, mode, tugas = null, kelasList = [], onSelesai }) => {
  const terbit = mode === 'terbit';
  const baru = mode === 'baru';
  const klien = useQueryClient();
  const [isian, setIsian] = useState(awal);
  const [mapel, setMapel] = useState(() => kelasList.find((k) => k.offeringId === awal.offeringIds[0])?.mapelId ?? '');
  const [berkas, setBerkas] = useState([]);
  const [kembar, setKembar] = useState([]); // nama berkas pilihan terakhir yang sudah ada di daftar
  const [lampiranLama, setLampiranLama] = useState(() => tugas?.lampiran ?? []);
  const [pemakaian, setPemakaian] = useState(PEMAKAIAN_AWAL);
  const [diperiksa, setDiperiksa] = useState(null); // aksi terakhir: galat bidang baru ditampilkan sesudah tombol ditekan
  const [daftarKelas, setDaftarKelas] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  const [selesai, setSelesai] = useState(false);
  const [pesan, setPesan] = useState(null);
  const [hapus, setHapus] = useState(null);
  const [kunciBuat] = useState(kunciBaru);
  // Kunci pengganti per kelas (hanya sesudah bentrok): kunci kelas lain, yang jawabannya mungkin belum sampai, tidak berubah.
  const kunciKelas = useRef({});
  const bidangDikirim = useRef(new Set());
  const sibukRef = useRef(false);

  const offeringPertama = isian.offeringIds[0];
  const pilihanTp = usePilihanTp(api, userId, terbit ? null : offeringPertama);
  const kotor = !selesai && (berkas.length > 0 || pemakaian !== PEMAKAIAN_AWAL || JSON.stringify(isian) !== JSON.stringify(awal));
  const tahan = useTahanPergi(kotor);

  const sasaran = sasaranAkhir(isian);
  const banyakKelas = baru && sasaran === 'FULL_CLASS';
  // Sesudah satu kelas tersimpan, daftar kelasnya tidak boleh bergeser.
  const kelasTerkunci = Boolean(daftarKelas?.some((k) => k.id));
  const opsiGalat = { hariIni, awal: baru ? null : awal, sudahTerbit: terbit };
  const galat = diperiksa ? periksaTugas(isian, { ...opsiGalat, terbitkan: diperiksa === 'terbit' }) : {};
  const maksLampiran = Number(isian.maksLampiran) || 0;
  const galatBerkas = periksaBerkas(berkas, { sudah: lampiranLama.length, maks: maksLampiran });

  const ubah = (perubahan) => {
    const hasil = { ...isian, ...perubahan };
    // Murid tertentu hanya untuk satu kelas.
    if (sasaranAkhir(hasil) === 'SELECTED' && hasil.offeringIds.length > 1) hasil.offeringIds = hasil.offeringIds.slice(0, 1);
    // Murid dan TP milik kelas pertama; ganti kelas berarti dipilih ulang.
    if (hasil.offeringIds[0] !== isian.offeringIds[0]) {
      hasil.murid = [];
      if (pemakaian.tp.length) setPemakaian({ ...pemakaian, tp: [] });
    }
    setIsian(hasil);
    setPesan(null);
  };

  const namaKelas = (offeringId) => {
    const k = kelasList.find((x) => x.offeringId === offeringId);
    return k ? `${k.mapel} ${k.kelas}` : `${tugas?.jadwal?.mapel ?? ''} ${tugas?.jadwal?.kelas ?? ''}`.trim() || 'Kelas';
  };

  const sesudahKirim = (hasil, terbitkan) => {
    klien.invalidateQueries({ queryKey: ['guru-tugas', userId] });
    if (tugas) klien.removeQueries({ queryKey: ['guru-tugas-rincian', userId, tugas.id] });
    if (!hasil.every((k) => k.selesai)) return;
    setSelesai(true);
    if (hasil.some(perluDilihat)) return;
    const tanpaLad = hasil.some((k) => k.tautan?.status === 'tanpa_kelas');
    const inti = terbitkan ? 'Tugas diterbitkan.' : 'Draf tersimpan.';
    onSelesai(hasil.length === 1 ? hasil[0].id : null, tanpaLad ? `${inti} Kelas yang belum ada di LAD tidak ditautkan.` : inti);
  };

  const simpanTerbit = async () => {
    const data = badanUbah(isian, awal, { sudahTerbit: true, metadata: tugas.metadata });
    if (Object.keys(data).length === 0) {
      setPesan({ jenis: 'info', teks: 'Tidak ada perubahan.' });
      return;
    }
    const masihSah = rekamSesi();
    await api.ubahTugas(tugas.id, data, { sesiMasihSama: masihSah });
    if (!masihSah()) return;
    setSelesai(true);
    klien.invalidateQueries({ queryKey: ['guru-tugas', userId] });
    klien.removeQueries({ queryKey: ['guru-tugas-rincian', userId, tugas.id] });
    onSelesai(tugas.id, 'Perubahan tersimpan.');
  };

  const kirim = async (terbitkan) => {
    if (sibukRef.current) return;
    setDiperiksa(terbitkan ? 'terbit' : 'simpan');
    setPesan(null);
    const salah = periksaTugas(isian, { ...opsiGalat, terbitkan });
    if (Object.keys(salah).length > 0 || galatBerkas) {
      setPesan({ jenis: 'galat', teks: 'Periksa isian yang ditandai.' });
      return;
    }
    if (terbitkan && !pemakaianLengkap(pemakaian) && pilihanTp.data?.tersedia) {
      setPesan({ jenis: 'galat', teks: 'Pilih TP yang dinilai, atau pilih Nanti saja.' });
      return;
    }
    sibukRef.current = true;
    setSibuk(true);
    try {
      if (terbit) {
        await simpanTerbit();
        return;
      }
      const masihSah = rekamSesi();
      const daftar = isian.offeringIds.map((id) => {
        const lama = daftarKelas?.find((k) => k.offeringId === id) ?? keadaanKelas(id, tugas?.id ?? null);
        // Draf yang sudah tersimpan masih perlu diterbitkan.
        return terbitkan && lama.status === 'DRAFT' ? { ...lama, selesai: false } : lama;
      });
      setDaftarKelas(daftar);
      const hasil = await kirimSemua(daftar, (keadaan) => kirimSatuKelas({
        api,
        unggah,
        keadaan,
        buat: (off) => badanBuat(isian, off, kunciKelas.current[off] ?? kunciBuat),
        gantiKunci: (off) => { kunciKelas.current[off] = kunciBaru(); },
        ubah: baru ? (off) => ({ offering_id: off, ...badanIsi(isian) }) : () => {
          const data = badanUbah(isian, awal, { metadata: tugas.metadata, dikirim: bidangDikirim.current });
          Object.keys(data).forEach((bidang) => bidangDikirim.current.add(bidang));
          return data;
        },
        berkas,
        terlihat: lampiranLama.map((l) => l.id),
        terbitkan,
        pemakaian,
        konfig: { sesiMasihSama: masihSah },
      }), (kemajuan) => masihSah() && setDaftarKelas(kemajuan));
      if (!masihSah()) return;
      // Terbit ditolak karena lampiran berubah: daftar di formulir mengikuti rincian yang baru dibaca.
      const dibaca = tugas && hasil.find((k) => k.id === tugas.id)?.dibaca;
      if (dibaca) setLampiranLama((d) => d.filter((l) => dibaca.includes(l.id)));
      sesudahKirim(hasil, terbitkan);
    } catch (e) {
      setPesan({ jenis: 'galat', teks: uraiGalatNilai(e).pesan });
    } finally {
      sibukRef.current = false;
      setSibuk(false);
    }
  };

  const hapusLampiran = async () => {
    if (sibukRef.current) return;
    sibukRef.current = true;
    const b = hapus;
    setSibuk(true);
    setPesan(null);
    const masihSah = rekamSesi();
    try {
      const tugasId = b.tugasId ?? tugas.id;
      await api.hapusLampiran(tugasId, b.id, { sesiMasihSama: masihSah });
      if (!masihSah()) return;
      setLampiranLama((daftar) => daftar.filter((l) => l.id !== b.id));
      setDaftarKelas((daftar) => daftar?.map((k) => (k.id === tugasId
        ? { ...k, tertinggal: k.tertinggal.filter((l) => l.id !== b.id), ragu: k.ragu.filter((id) => id !== b.id) }
        : k)) ?? null);
      klien.removeQueries({ queryKey: ['guru-tugas-rincian', userId, tugasId] });
    } catch (e) {
      if (masihSah()) setPesan({ jenis: 'galat', teks: uraiGalatNilai(e).pesan });
    } finally {
      sibukRef.current = false;
      setHapus(null);
      setSibuk(false);
    }
  };

  const mapelList = [...new Map(kelasList.map((k) => [k.mapelId, k.mapel]))];
  const kelasMapel = kelasList.filter((k) => k.mapelId === mapel);
  const mati = sibuk || (selesai && !terbit);
  const matiDraf = mati || terbit;
  const adaDraf = daftarKelas?.some((k) => k.id);

  return (
    <>
      <KartuGuru id="tg-isi" judul="Isi tugas">
        <div className="tg-grid">
          {!terbit && (
            <>
              <Bidang label="Mata pelajaran">
                <Pilihan
                  nilai={mapel} mati={mati || kelasTerkunci} daftar={[['', 'Pilih mata pelajaran'], ...mapelList]}
                  onUbah={(v) => { setMapel(v); ubah({ offeringIds: [] }); }}
                />
              </Bidang>
              <fieldset className="tg-kelas">
                <legend>{banyakKelas ? 'Kelas (boleh lebih dari satu)' : 'Kelas'}</legend>
                <div>
                  {kelasMapel.map((k) => (
                    <label key={k.offeringId}>
                      <input
                        type={banyakKelas ? 'checkbox' : 'radio'} name="tg-kelas" disabled={mati || kelasTerkunci}
                        checked={isian.offeringIds.includes(k.offeringId)}
                        onChange={(e) => {
                          if (!banyakKelas) ubah({ offeringIds: [k.offeringId] });
                          else ubah({ offeringIds: e.target.checked ? [...isian.offeringIds, k.offeringId] : isian.offeringIds.filter((id) => id !== k.offeringId) });
                        }}
                      />
                      <span>{k.kelas}</span>
                    </label>
                  ))}
                  {!mapel && <p className="pn-ket">Pilih mata pelajaran dulu.</p>}
                </div>
                {galat.kelas && <small className="tg-galat" role="alert">{galat.kelas}</small>}
              </fieldset>
            </>
          )}
          <Bidang label="Judul" galat={galat.judul} lebar>
            <input className="inp" maxLength={255} value={isian.judul} disabled={mati} aria-invalid={Boolean(galat.judul) || undefined} onChange={(e) => ubah({ judul: e.target.value })} />
          </Bidang>
          <Bidang label="Instruksi (opsional)" lebar>
            <textarea className="txa" rows={4} value={isian.instruksi} disabled={mati} onChange={(e) => ubah({ instruksi: e.target.value })} />
          </Bidang>
          <Bidang label="Batas pengumpulan" galat={galat.tenggat}>
            <TombolTanggal label="Batas pengumpulan" min={hariIni} nilai={isian.tenggat} disabled={mati} aria-invalid={Boolean(galat.tenggat) || undefined} onChange={(v) => ubah({ tenggat: v })} />
          </Bidang>
          <Bidang label="Nilai maksimal (opsional)" galat={galat.nilaiMaks} ket="Kosong berarti 100.">
            <input className="inp" inputMode="numeric" maxLength={3} value={isian.nilaiMaks} disabled={mati} aria-invalid={Boolean(galat.nilaiMaks) || undefined} onChange={(e) => ubah({ nilaiMaks: e.target.value.trim() })} />
          </Bidang>
          <label className="tg-centang tg-penuh">
            <input type="checkbox" checked={isian.terlambat} disabled={mati} onChange={(e) => ubah({ terlambat: e.target.checked })} />
            <span>Terima pengumpulan terlambat</span>
          </label>
          {isian.terlambat && (
            <Bidang label="Batas pengumpulan terlambat" galat={galat.batasTerlambat}>
              <TombolTanggal label="Batas pengumpulan terlambat" min={isian.tenggat || hariIni} nilai={isian.batasTerlambat} disabled={mati} aria-invalid={Boolean(galat.batasTerlambat) || undefined} onChange={(v) => ubah({ batasTerlambat: v })} />
            </Bidang>
          )}
        </div>
      </KartuGuru>

      {!terbit && (
        <>
          <KartuGuru id="tg-jenis" judul="Jenis dan pengumpulan">
            <div className="tg-grid">
              <Bidang label="Kategori" ket={wajibMuridTertentu(isian.kategori) ? `${isian.kategori} adalah tugas susulan: pilih murid tertentu.` : undefined}>
                <Pilihan nilai={isian.kategori} mati={matiDraf || (kelasTerkunci && isian.offeringIds.length > 1)} daftar={KATEGORI_TUGAS} onUbah={(v) => ubah({ kategori: v })} />
              </Bidang>
              <Bidang label="Sifat tugas">
                <Pilihan nilai={isian.sifat} mati={matiDraf} daftar={SIFAT_TUGAS} onUbah={(v) => ubah({ sifat: v })} />
              </Bidang>
              <Bidang label="Jenis soal (opsional)" ket={JENIS_SOAL.find(([k]) => k === isian.jenisSoal)?.[2]}>
                <Pilihan nilai={isian.jenisSoal} mati={matiDraf} daftar={[['', 'Tidak ditentukan'], ...JENIS_SOAL.map(([k, l]) => [k, l])]} onUbah={(v) => ubah({ jenisSoal: v })} />
              </Bidang>
              <Bidang label="KKM (opsional)" galat={galat.kkm}>
                <input className="inp" inputMode="numeric" maxLength={3} value={isian.kkm} disabled={matiDraf} aria-invalid={Boolean(galat.kkm) || undefined} onChange={(e) => ubah({ kkm: e.target.value.trim() })} />
              </Bidang>
              <Bidang label="Mode pengumpulan" ket={isian.mode === 'TEXT' ? 'Offline: murid mengumpulkan di luar aplikasi.' : undefined}>
                <Pilihan nilai={isian.mode} mati={matiDraf} daftar={MODE_PENGUMPULAN} onUbah={(v) => ubah({ mode: v })} />
              </Bidang>
              <Bidang label="Maks. lampiran" galat={galat.maksLampiran} ket="0 sampai 10, dipakai juga untuk lampiran soal.">
                <input className="inp" inputMode="numeric" maxLength={2} value={isian.maksLampiran} disabled={matiDraf} aria-invalid={Boolean(galat.maksLampiran) || undefined} onChange={(e) => ubah({ maksLampiran: e.target.value.trim() })} />
              </Bidang>
              <Bidang label="Sasaran">
                <Pilihan
                  nilai={sasaran} mati={matiDraf || wajibMuridTertentu(isian.kategori) || kelasTerkunci}
                  daftar={[['FULL_CLASS', 'Satu kelas'], ['SELECTED', 'Murid tertentu']]} onUbah={(v) => ubah({ sasaran: v })}
                />
              </Bidang>
              {sasaran === 'SELECTED' && (
                <div className="tg-penuh">
                  <PilihMurid api={api} userId={userId} offeringId={offeringPertama} dipilih={isian.murid} mati={mati} onUbah={(murid) => ubah({ murid })} />
                  {galat.murid && <p className="tg-galat" role="alert">{galat.murid}</p>}
                </div>
              )}
            </div>
          </KartuGuru>

          <KartuGuru id="tg-lampiran" judul="Lampiran soal" sub="PDF, JPEG, PNG, atau HEIC. Paling besar 9,5 MiB per berkas.">
            <BerkasGuru lampiran={lampiranLama} mati={mati} onHapus={tugas ? setHapus : undefined} />
            {berkas.length > 0 && (
              <ul className="tg-berkas">
                {berkas.map((b, i) => (
                  <li key={`${b.name}-${b.size}-${b.lastModified}`}>
                    <span className="tg-nama"><b>{b.name}</b><small>{`${formatUkuranBerkas(b.size)}, ${keteranganBerkas(b, daftarKelas ?? [])}`}</small></span>
                    <span className="tg-tombol"><button type="button" className="bt tolak" disabled={mati} onClick={() => { setBerkas(berkas.filter((_, j) => j !== i)); setKembar([]); }}>Batal</button></span>
                  </li>
                ))}
              </ul>
            )}
            <label className="btn-s tg-pilih">
              Pilih berkas
              <input
                type="file" multiple accept={TIPE_DITERIMA} disabled={mati}
                onChange={(e) => {
                  const hasil = gabungPilihan(berkas, [...e.target.files]);
                  setBerkas(hasil.berkas);
                  setKembar(hasil.kembar);
                  setPesan(null);
                  e.target.value = '';
                }}
              />
            </label>
            {kembar.length > 0 && <p className="pn-ket" role="status">{`${kembar.join(', ')} sudah ada di daftar pilihan, jadi tidak ditambahkan lagi. Untuk menggantinya, tekan Batal pada berkas itu lalu pilih lagi.`}</p>}
            {galatBerkas && <p className="tg-galat" role="alert">{galatBerkas}</p>}
          </KartuGuru>

          {offeringPertama && (
            <section className="kt gr-card">
              <PemakaianPenilaian
                pilihanTp={pilihanTp.data} memuat={pilihanTp.isLoading} galat={pilihanTp.error} onUlang={() => pilihanTp.refetch()}
                nilai={pemakaian} onUbah={setPemakaian} mati={mati}
              />
              {pemakaian.pilihan !== 'NANTI' && <p className="pn-ket pn-pesan">Pilihan ini dikirim saat tugas diterbitkan. Draf yang diterbitkan nanti perlu dipilih lagi.</p>}
            </section>
          )}
        </>
      )}

      {daftarKelas && !(selesai && !daftarKelas.some(perluDilihat)) && (
        <HasilKirim
          daftar={daftarKelas} namaKelas={namaKelas} api={api} userId={userId} pemakaian={pemakaian} sibuk={sibuk}
          onTertaut={(offeringId, tautan) => setDaftarKelas((d) => d.map((k) => (k.offeringId === offeringId ? { ...k, tautan } : k)))}
          onHapus={(k, b) => setHapus({ ...b, tugasId: k.id })}
        />
      )}

      {pesan?.jenis === 'galat' && <div className="kx-er" role="alert">{pesan.teks}</div>}
      {pesan?.jenis === 'info' && <div className="gp-note mute" role="status"><p>{pesan.teks}</p></div>}

      <div className="pn-kaki">
        {terbit && <button type="button" className="btn-p" disabled={mati} onClick={() => kirim(false)}>{sibuk ? 'Menyimpan...' : 'Simpan perubahan'}</button>}
        {!terbit && !selesai && (
          <>
            <button type="button" className="btn-s" disabled={sibuk} onClick={() => kirim(false)}>Simpan draf</button>
            <button type="button" className="btn-p" disabled={sibuk} onClick={() => kirim(true)}>{sibuk ? 'Mengirim...' : adaDraf ? 'Coba terbitkan lagi' : 'Terbitkan'}</button>
          </>
        )}
        {!terbit && selesai && <button type="button" className="btn-p" onClick={() => onSelesai(null, '')}>Ke daftar tugas</button>}
      </div>

      <DialogLaporan
        buka={Boolean(hapus)} onTutup={() => setHapus(null)} judul="Hapus lampiran?" keterangan="Berkas dihapus dari draf ini."
        kaki={(
          <>
            <button type="button" className="btn-s" disabled={sibuk} onClick={() => setHapus(null)}>Batal</button>
            <button type="button" className="btn-p" disabled={sibuk} onClick={hapusLampiran}>Hapus</button>
          </>
        )}
      />
      <DialogTinggalkan tahan={tahan} />
    </>
  );
};

FormulirTugas.propTypes = {
  api: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  hariIni: PropTypes.string.isRequired,
  awal: PropTypes.object.isRequired,
  mode: PropTypes.oneOf(['baru', 'draf', 'terbit']).isRequired,
  tugas: PropTypes.object,
  kelasList: PropTypes.array,
  onSelesai: PropTypes.func.isRequired,
};

export default FormulirTugas;

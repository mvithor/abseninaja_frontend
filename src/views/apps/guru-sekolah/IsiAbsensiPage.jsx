// Halaman "Isi absensi" guru: absensi murid dan jurnal satu sesi dari jadwal hari ini, logikanya sama dengan aplikasi
// ponsel (operasional.MD backend bagian 71). Alamat hanya memuat id sesi. Server yang belum punya rute isian tetap
// menampilkan keterangan lama.
import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/pg.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import 'src/apps/guru-sekolah/desain/guru.css';
import 'src/apps/guru-sekolah/isi-absensi/isiAbsensi.css';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import PanelAbsensi from 'src/apps/guru-sekolah/isi-absensi/PanelAbsensi';
import PanelJurnal from 'src/apps/guru-sekolah/isi-absensi/PanelJurnal';
import useAbsensiSesi, { OPSI_DATA_SESI } from 'src/apps/guru-sekolah/isi-absensi/useAbsensiSesi';
import useJurnalSesi from 'src/apps/guru-sekolah/isi-absensi/useJurnalSesi';
import useTahanPergi from 'src/apps/guru-sekolah/isi-absensi/useTahanPergi';
import { buatApiIsi } from 'src/apps/guru-sekolah/isi-absensi/apiIsi';
import { sasaranJurnal, tidakHadirJam } from 'src/apps/guru-sekolah/isi-absensi/aturanAbsensi';
import { alasanTanpaIsiBaru, jamBlok, sasaranJurnalSesi } from 'src/apps/guru-sekolah/isi-absensi/aturanJam';
import { absensiTanpaAkses, uraiGalat } from 'src/apps/guru-sekolah/isi-absensi/galatIsi';
import { ambilJadwalHariIni, blokSesi, bolehIsiBlok, kunciJadwalHariIni, ulangiJadwal } from 'src/apps/guru-sekolah/dasbor/jadwalDasbor';
import { titikJam } from 'src/apps/guru-sekolah/dasbor/presensiDasbor';
import { tanggalPanjang } from 'src/apps/guru-sekolah/dasbor/ringkasDasbor';
import { hariIniDiZona } from 'src/apps/agenda-akademik/aturanAgenda';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import { rekamSesi } from 'src/utils/cacheSesi';
import { blokRiwayat } from 'src/apps/guru-sekolah/isi-absensi/aturanRiwayat';
import { AKAR_GURU, RUTE_RIWAYAT_JURNAL } from 'src/theme/admin/rute';
import { alasanDigantikan, digantikan, gabungGanti, gantiBlok, gantiDariMeta, teksGanti, teksGantiSebagian } from 'src/apps/guru-sekolah/piket/keteranganGanti';

const Kepala = ({ judul = 'Isi absensi', sub = [], onKembali }) => (
  <div className="kepala">
    <div>
      <h1 className="ju">{judul}</h1>
      {sub.length > 0 && <div className="kx-sub">{sub.map((t) => <span key={t}>{t}</span>)}</div>}
    </div>
    <button type="button" className="btn-s" onClick={onKembali}>Kembali</button>
  </div>
);
Kepala.propTypes = { judul: PropTypes.string, sub: PropTypes.arrayOf(PropTypes.string), onKembali: PropTypes.func.isRequired };

const Bingkai = ({ children }) => (
  <HalamanKepsek judul="Isi absensi" keterangan="Absensi murid dan jurnal mengajar satu sesi">
    <div className="ct kx ia">{children}</div>
  </HalamanKepsek>
);
Bingkai.propTypes = { children: PropTypes.node.isRequired };

const KeteranganPonsel = () => (
  <div className="gp-note mute" role="status"><p>Pengisian absensi dilakukan lewat aplikasi ponsel.</p></div>
);

const Kosong = ({ judul, pesan }) => <section className="kt gr-card"><div className="kx-ok"><b>{judul}</b><span>{pesan}</span></div></section>;
Kosong.propTypes = { judul: PropTypes.string.isRequired, pesan: PropTypes.string.isRequired };

const PESAN_GANTI_HARI = 'Tanggal sudah berganti sejak sesi ini dibuka. Isian di layar tidak dikirim; salin bila perlu, lalu buka sesi dari jadwal hari ini.';
const PESAN_TANPA_AKSES = 'Akun ini tidak lagi memiliki akses ke jadwal ini. Isian yang belum dikirim dibuang.';
const PESAN_SESI_HILANG = 'Sesi ini tidak lagi ada di jadwal hari ini. Isian yang belum dikirim dibuang.';

const alasanTanpaIsian = (blok, diganti) => {
  if (diganti) return 'Sesi ini digantikan guru lain.';
  if (blok.izin_guru) return 'Guru tercatat izin atau sakit pada sesi ini.';
  if (blok.keadaan === 'akan_datang') return 'Sesi ini belum dimulai.';
  return 'Batas pengisian sesi ini sudah lewat.';
};

const TanpaAkses = () => <Kosong judul="Akses tidak tersedia" pesan={PESAN_TANPA_AKSES} />;

export const LayarSesi = ({
  blok: blokJadwal, tanggal, userId, onMuatJadwal, onDicabut, kunci = '', alasanKunci, judul, kembaliKe = AKAR_GURU,
}) => {
  const api = useMemo(() => buatApiIsi(axiosInstance), []);
  // Blok sebagian jam digantikan dipersempit ke jam sah guru asal (selama masih ada yang dapat dikerjakan); selain itu
  // blok apa adanya, dan blok yang digantikan tetap hanya baca.
  const blok = useMemo(() => blokSesi(blokJadwal), [blokJadwal]);
  const jam = jamBlok(blok);
  const terisiAwal = Boolean(blok.absensi_sudah_diisi || jam?.some((j) => j.absensi));
  const digantikanAwal = digantikan(blok.penggantian);
  const lengkapiAwal = terisiAwal && !digantikanAwal && Boolean(jam?.some((j) => !j.absensi && j.bisaAbsensi)) && !alasanTanpaIsiBaru(blok);
  // Mode awal dipotret sekali: jadwal yang dimuat ulang sesudah menyimpan tidak boleh mengganti formulir di tengah jalan.
  const [modeAwal] = useState(() => {
    if (lengkapiAwal) return 'masuk';
    if (terisiAwal) return 'ubah';
    return !digantikanAwal && bolehIsiBlok(blok) ? 'masuk' : null;
  });
  const [tersimpan, setTersimpan] = useState(terisiAwal);
  const [jurnalBaru, setJurnalBaru] = useState({});
  const [jurnalSatu, setJurnalSatu] = useState(null); // jam yang absensinya baru diisi sendirian
  const [sasaran, setSasaran] = useState(() => ({ jadwal_pelajaran_id: blok.id, apply_block: true }));
  // Blok sebagian (jam sah saja): tab awal hanya ke Jurnal bila ada jam sah yang jurnalnya masih dapat diisi.
  const jurnalKurang = blok.gantiSebagian && jam
    ? jam.some((j) => !j.jurnalId && j.bisaJurnal)
    : !blok.jurnal_sudah_diisi || Boolean(jam?.some((j) => !j.jurnalId && j.bisaJurnal));
  const [tab, setTab] = useState(() => (terisiAwal && !lengkapiAwal && !digantikanAwal && jurnalKurang ? 'jurnal' : 'absensi'));
  const [pilihanSasaran, setPilihanSasaran] = useState(null);
  const [jamBentrok, setJamBentrok] = useState([]); // jam yang jurnalnya ternyata sudah ada
  const [kabar, setKabar] = useState('');
  const alasan = alasanKunci ?? (() => kunci);
  const tanpaIsiBaru = alasanTanpaIsiBaru(blok);
  // Pesan server saat menulis ditolak karena sesi sudah digantikan; berlaku bagi absensi dan jurnal.
  // `sah`: susunan jam saat permintaan tulis DIMULAI (dikirim hook), bukan susunan jadwal saat balasan tiba. Pada blok
  // sebagian, jadwal terbaru dengan jam sah yang berbeda dan masih tersisa melepaskan kunci ini; kalau tidak ada jam sah
  // tersisa (atau jadwal tidak berubah sejak kirim) layar tetap hanya baca.
  const [ditolak, setDitolak] = useState(null);
  const sah = String(blok.jadwal_ids);
  const setDitolakGanti = (pesan, sahKirim) => setDitolak({ pesan, sah: sahKirim ?? sah });
  useEffect(() => {
    if (ditolak && blok.gantiSebagian && ditolak.sah !== sah) setDitolak(null);
  }, [ditolak, blok.gantiSebagian, sah]);
  const gantiJadwal = gantiBlok(blok);
  const kunciGanti = alasanDigantikan(gantiJadwal, blok.jadwal_ids) || ditolak?.pesan || '';
  const [jamDiisi, setJamDiisi] = useState(null); // jam yang absensinya barusan ditulis
  // 404 yang bisa berarti penugasan dicabut: data murid ditahan sampai roster mengonfirmasi hak kelas.
  const [ragu, setRagu] = useState(0);
  const onRagu = () => setRagu((n) => n + 1);
  const hakKelas = useQuery({
    ...OPSI_DATA_SESI, queryKey: ['guru-isi-hak', userId, blok.id, tanggal, ragu], enabled: ragu > 0,
    queryFn: () => api.roster(blok.id, tanggal, { sesiMasihSama: rekamSesi() }).then(() => true),
  });
  const hakDitahan = ragu > 0 && hakKelas.data !== true;

  const absensi = useAbsensiSesi({
    api, userId, blok, tanggal, modeAwal, alasanKunci: alasan, onRagu, onBlokBerubah: onMuatJadwal,
    kunciGanti,
    // Penolakan di satu jalur juga memuat ulang data bagian lain.
    onDigantikan: (pesan, sahKirim) => { setDitolakGanti(pesan, sahKirim); jurnal.muatUlang(); },
    onTersimpan: (jamTertulis, semua, satu = null) => {
      if (jamTertulis) {
        setSasaran(sasaranJurnal(jamTertulis, blok.id));
        setJurnalSatu(satu);
        setJamDiisi(jamTertulis);
      }
      if (semua && !tersimpan && !blok.jurnal_id) {
        setTab('jurnal');
        setKabar('Absensi tersimpan. Lanjutkan dengan jurnal mengajar.');
      }
      setTersimpan(true);
      onMuatJadwal();
    },
  });
  const diganti = Boolean(absensi.alasanGanti);
  const penggantian = gabungGanti(gantiJadwal, absensi.penggantian);
  let keteranganGanti = diganti && !digantikan(penggantian) ? absensi.alasanGanti : teksGanti(penggantian, blok.jadwal_ids);
  if (!diganti && blok.gantiSebagian) keteranganGanti = teksGantiSebagian(blok.gantiSebagian, blok.jam);
  const tanpaMurid = modeAwal === 'masuk' && absensi.siap && absensi.murid.length === 0;
  const terisiJam = absensi.mode === 'ubah' && absensi.siap ? [...new Set((absensi.muridBlok ?? absensi.murid).flatMap((m) => m.baris?.map((b) => b.jam) ?? []))] : null;
  const rencana = sasaranJurnalSesi({
    blok, jamIds: blok.jadwal_ids, jam, baru: jurnalBaru, sasaran, terisi: terisiJam, satu: jurnalSatu,
  });
  // Bawaan: sesudah 409 jurnal jam yang bentrok; selain itu jam yang belum berjurnal, supaya "Lengkapi jurnal" tidak
  // membuka jurnal jam lain.
  const tujuan = rencana.daftar.find((t) => t.kunci === pilihanSasaran)
    ?? rencana.daftar.find((t) => t.jurnalId && t.jam.some((id) => jamBentrok.includes(id)))
    ?? rencana.daftar.find((t) => !t.jurnalId && t.jam.length === 1 && t.jam[0] === jurnalSatu)
    ?? rencana.daftar.find((t) => !t.jurnalId) ?? rencana.daftar[0] ?? null;
  const jurnalId = tujuan?.jurnalId ?? null;
  const jurnalTerbuka = rencana.daftar.some((t) => t.jurnalId)
    || (!diganti && bolehIsiBlok(blok) && (tersimpan || tanpaMurid) && rencana.daftar.length > 0);
  const jurnal = useJurnalSesi({
    api, userId, blok, tanggal, jurnalId, jamBaru: tujuan && !jurnalId ? tujuan.jam : [], alasanKunci: alasan,
    aktif: jurnalTerbuka && tab === 'jurnal', onRagu, onBlokBerubah: onMuatJadwal,
    kunciGanti: absensi.alasanGanti,
    onDigantikan: (pesan, sahKirim) => { setDitolakGanti(pesan, sahKirim); absensi.muatUlangDigantikan(); },
    onTersimpan: (baris) => {
      setJurnalBaru((lama) => ({
        ...lama, ...Object.fromEntries(baris.filter((b) => b.id).map((b) => [b.jadwal_pelajaran_id ?? blok.id, b.id])),
      }));
      if (baris[0]?.jadwal_pelajaran_id) setPilihanSasaran(baris[0].jadwal_pelajaran_id);
      setKabar('');
      onMuatJadwal();
    },
    onSudahAda: (jamDicari) => {
      setJamBentrok(jamDicari);
      setPilihanSasaran(null);
      onMuatJadwal();
    },
  });
  const dicabut = Boolean(absensi.aksesHilang || jurnal.hasil?.akses || (hakDitahan && absensiTanpaAkses(hakKelas.error)))
    || [absensi.status.error, jurnal.pilihan.error, jurnal.detail.error].some((g) => g && uraiGalat(g).jenis === 'akses');
  useEffect(() => { if (dicabut) onDicabut?.(); }, [dicabut, onDicabut]);
  // Isian dibuang saat akses dicabut, jadi Kembali tidak boleh tertahan oleh draf yang dialognya tidak lagi tampil.
  const tahan = useTahanPergi(!dicabut && (absensi.kotor || jurnal.kotor));

  const belumAda = absensi.hasil?.belumAda || jurnal.hasil?.belumAda
    || [absensi.status.error, absensi.data.error, jurnal.pilihan.error].some((g) => g && uraiGalat(g).jenis === 'belum_ada');
  const sub = [
    `${blok.mapel || '-'} · ${blok.kelas || '-'}`,
    `${titikJam(blok.jam_mulai) ?? '-'} sampai ${titikJam(blok.jam_selesai) ?? '-'}`,
    tanggalPanjang(tanggal),
  ];
  // Sesi yang ternyata digantikan dan tidak punya jurnal kembali ke absensi, bukan ke bagian yang tertutup.
  const bagian = diganti && !jurnalTerbuka && !jurnal.kotor ? 'absensi' : tab;
  // Ringkasan tidak hadir memakai baris jam yang jurnalnya dibuka, bukan jam pertama blok.
  const jamDetail = jurnalId && !jam ? jurnal.detail.data?.jadwal_pelajaran_id : null;
  const tidakHadir = tersimpan && absensi.siap && absensi.mode === 'ubah' && tujuan
    ? tidakHadirJam(absensi.muridBlok ?? absensi.murid, jamDetail ? [jamDetail] : tujuan.jam, absensi.peta, absensi.keJam) : null;

  // Jurnal baru pada blok: jam yang akan ditulis disebut sebelum dikirim, juga yang tidak baru saja diisi.
  let cakupanJurnal = '';
  if (tujuan && !jurnalId && blok.jadwal_ids?.length > 1 && !jurnal.bacaSaja) {
    const ke = (ids) => ids.map(absensi.keJam).join(', ');
    const lain = jamDiisi ? jurnal.sasaranKirim.filter((id) => !jamDiisi.includes(id)) : [];
    cakupanJurnal = `Jurnal ini akan disimpan untuk jam ke ${ke(jurnal.sasaranKirim)}.${
      lain.length && lain.length < jurnal.sasaranKirim.length ? ` Termasuk jam ke ${ke(lain)}, yang tidak diisi barusan.` : ''}`;
  }

  let isi;
  if (bagian === 'absensi') {
    isi = modeAwal ? <PanelAbsensi a={absensi} /> : <Kosong judul="Absensi tidak dapat diisi" pesan={alasanTanpaIsian(blok, diganti)} />;
  } else if (jurnalTerbuka || jurnal.kotor) {
    isi = <PanelJurnal j={jurnal} edit={Boolean(jurnalId)} tidakHadir={tidakHadir} />;
  } else {
    isi = <Kosong judul="Jurnal tidak dapat diisi" pesan={alasanTanpaIsian(blok, diganti)} />;
  }

  if (dicabut) {
    return (
      <Bingkai>
        <Kepala judul={judul} onKembali={() => tahan.pergi(kembaliKe)} />
        <TanpaAkses />
      </Bingkai>
    );
  }

  return (
    <Bingkai>
      <Kepala judul={judul} sub={sub} onKembali={() => tahan.pergi(kembaliKe)} />
      {kunci && <div className="kx-er" role="alert">{kunci}</div>}
      {keteranganGanti && <div className="gp-note mute" role="status"><p>{keteranganGanti}</p></div>}
      {!kunci && !diganti && tanpaIsiBaru && <div className="gp-note mute" role="status"><p>{tanpaIsiBaru}</p></div>}
      {hakDitahan && (hakKelas.isError ? (
        <GalatKp
          judul="Akses kelas belum bisa dipastikan"
          pesan={`Daftar murid ditahan sampai akses kelas dipastikan. ${uraiGalat(hakKelas.error).pesan}`} onUlang={() => hakKelas.refetch()}
        />
      ) : <Kosong judul="Memeriksa akses kelas" pesan="Daftar murid tampil kembali sesudah akses dipastikan." />)}
      {hakDitahan ? null : belumAda ? <KeteranganPonsel /> : (
        <>
          <div className="ia-atas">
            <div className="seg" role="group" aria-label="Bagian isian">
              <button type="button" aria-pressed={bagian === 'absensi'} onClick={() => setTab('absensi')}>Absensi murid</button>
              <button type="button" aria-pressed={bagian === 'jurnal'} disabled={!jurnalTerbuka && !jurnal.kotor} onClick={() => setTab('jurnal')}>Jurnal</button>
            </div>
          </div>
          {!diganti && !jurnalTerbuka && !tersimpan && modeAwal === 'masuk' && <p className="ia-ket">Jurnal diisi sesudah absensi disimpan.</p>}
          {kabar && bagian === 'jurnal' && <div className="gp-note strong" role="status"><p>{kabar}</p></div>}
          {bagian === 'jurnal' && jurnalTerbuka && rencana.daftar.length > 1 && (
            <div className="seg ia-jam" role="group" aria-label="Jurnal jam ke">
              {rencana.daftar.map((t) => (
                <button
                  key={t.kunci} type="button" aria-pressed={tujuan.kunci === t.kunci} disabled={jurnal.kotor && tujuan.kunci !== t.kunci}
                  onClick={() => { if (tujuan.kunci !== t.kunci) { jurnal.batalkan(); setPilihanSasaran(t.kunci); } }}
                >
                  {`Jam ke ${t.ke}${t.jurnalId ? '' : ' (belum diisi)'}`}
                </button>
              ))}
            </div>
          )}
          {bagian === 'jurnal' && rencana.daftar.length > 1 && tujuan.jurnalId && !jurnal.bacaSaja && (
            <p className="ia-ket">{`Materi dan catatan yang diubah hanya berlaku untuk jam ke ${tujuan.ke}. Tujuan pembelajaran dan kegiatan berlaku untuk semua jam yang dikirim bersama.`}</p>
          )}
          {!diganti && bagian === 'jurnal' && rencana.catatan && <p className="ia-ket">{rencana.catatan}</p>}
          {bagian === 'jurnal' && jurnalTerbuka && cakupanJurnal && <p className="ia-ket">{cakupanJurnal}</p>}
          {!diganti && bagian === 'jurnal' && rencana.tertutup.length > 0 && (
            <p className="ia-ket">
              {`Jam ke ${rencana.tertutup.join(', ')} belum berisi jurnal dan tidak dapat diisi ${
                blok.riwayat ? 'dari riwayat.' : 'lagi dari web. Lengkapi lewat aplikasi ponsel.'}`}
            </p>
          )}
          {isi}
        </>
      )}
      <DialogLaporan
        buka={tahan.ditahan} onTutup={tahan.tetap} judul="Tinggalkan isian?" keterangan="Isian yang belum dikirim akan hilang."
        kaki={(
          <>
            <button type="button" className="btn-s" onClick={tahan.tinggalkan}>Tinggalkan</button>
            <button type="button" className="btn-p" onClick={tahan.tetap}>Tetap di sini</button>
          </>
        )}
      />
    </Bingkai>
  );
};
LayarSesi.propTypes = {
  blok: PropTypes.object.isRequired, tanggal: PropTypes.string.isRequired, userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onMuatJadwal: PropTypes.func.isRequired, onDicabut: PropTypes.func, kunci: PropTypes.string, alasanKunci: PropTypes.func,
  judul: PropTypes.string, kembaliKe: PropTypes.string,
};

/**
 * Entri riwayat jurnal: rincian tiap jam butir itu dan susunan jam bloknya, lalu layar sesi yang sama. Jumlah permintaan
 * mengikuti jumlah jam satu blok, tidak pernah jumlah baris riwayat.
 */
const SesiRiwayat = ({ jurnalIds, userId }) => {
  const api = useMemo(() => buatApiIsi(axiosInstance), []);
  const klien = useQueryClient();
  const navigate = useNavigate();
  // Daftar riwayat menitipkan saringannya, supaya Kembali menuju daftar yang sama.
  const saring = useLocation().state?.saring;
  const keDaftar = `${RUTE_RIWAYAT_JURNAL}${typeof saring === 'string' && saring.startsWith('?') ? saring : ''}`;
  const entri = useQuery({
    ...OPSI_DATA_SESI,
    queryKey: ['guru-riwayat-entri', userId, jurnalIds.join()],
    queryFn: async () => {
      const konfig = { sesiMasihSama: rekamSesi() };
      const rinci = await Promise.all(jurnalIds.map((id) => api.jurnal(id, konfig)));
      const roster = await api.roster(rinci[0].jadwal_pelajaran_id, rinci[0].tanggal, konfig);
      const hasil = blokRiwayat(rinci, roster?.meta);
      const penggantian = gantiDariMeta(roster?.meta);
      return penggantian ? { ...hasil, blok: { ...hasil.blok, penggantian } } : hasil;
    },
  });

  if (entri.data) {
    return (
      <LayarSesi
        key={jurnalIds.join()} blok={entri.data.blok} tanggal={entri.data.tanggal} userId={userId}
        judul="Ubah isian" kembaliKe={keDaftar}
        onMuatJadwal={() => klien.invalidateQueries({ queryKey: ['guru-riwayat-jurnal'] })}
      />
    );
  }
  let isi = (
    <div className="gr-sk" aria-busy="true">
      <span className="sk" style={{ height: 44, borderRadius: 12 }} />
      <span className="sk" style={{ height: 300, borderRadius: 12 }} />
    </div>
  );
  if (entri.isError) {
    isi = absensiTanpaAkses(entri.error)
      ? <TanpaAkses />
      : <GalatKp judul="Jurnal belum bisa dibuka" pesan={uraiGalat(entri.error).pesan} onUlang={() => entri.refetch()} />;
  }
  return (
    <Bingkai>
      <Kepala judul="Ubah isian" onKembali={() => navigate(keDaftar)} />
      {isi}
    </Bingkai>
  );
};
SesiRiwayat.propTypes = {
  jurnalIds: PropTypes.arrayOf(PropTypes.string).isRequired, userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
};

const IsiAbsensiPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const zona = useSchoolTimezone();
  const hariIni = hariIniDiZona(zona);
  const navigate = useNavigate();
  const parameter = new URLSearchParams(useLocation().search);
  const sesi = parameter.get('sesi');
  const jurnalRiwayat = (parameter.get('jurnal') ?? '').split(',').filter(Boolean);
  const jadwal = useQuery({
    queryKey: kunciJadwalHariIni(userId, hariIni), queryFn: () => ambilJadwalHariIni(axiosInstance), retry: ulangiJadwal,
    refetchOnMount: 'always', enabled: jurnalRiwayat.length === 0,
  });
  const [potret, setPotret] = useState(null);
  const [dicabut, setDicabut] = useState('');
  const kembali = () => navigate(AKAR_GURU);
  if (jurnalRiwayat.length > 0) return <SesiRiwayat key={jurnalRiwayat.join()} jurnalIds={jurnalRiwayat} userId={userId} />;

  const ditemukan = jadwal.data?.data?.find((b) => String(b.id) === sesi) ?? null;
  const adaRute = Array.isArray(ditemukan?.jadwal_ids);
  // Hanya hasil pengambilan yang berhasil yang dipakai; salinan lama sesudah gagal tidak membuka formulir.
  const segar = Boolean(jadwal.isFetchedAfterMount && jadwal.isSuccess);
  const tanggalServer = jadwal.data?.meta?.tanggal ?? null;
  // Sesi terikat pada akun, id jadwal, dan tanggal server saat dibuka. Data hari lain tidak disambungkan ke isiannya.
  const kunciPotret = `${userId}|${sesi}`;
  if (segar && ditemukan && adaRute) {
    if (potret?.kunci !== kunciPotret) {
      setPotret({ kunci: kunciPotret, blok: ditemukan, tanggal: tanggalServer ?? hariIni, hariKlien: hariIni });
    } else if ((tanggalServer ?? hariIni) === potret.tanggal && potret.blok !== ditemukan) {
      setPotret({ ...potret, blok: ditemukan });
    }
  }

  if (potret?.kunci === kunciPotret) {
    const gantiHari = hariIni !== potret.hariKlien || Boolean(tanggalServer && tanggalServer !== potret.tanggal);
    // Akses dicabut: data murid yang sudah dimuat dilepas (gcTime 0 membuang kuerinya).
    const dilepas = dicabut === kunciPotret || (segar && jadwal.data === null);
    if (dilepas || (segar && !gantiHari && !(ditemukan && adaRute))) {
      return (
        <Bingkai>
          <Kepala onKembali={kembali} />
          {dilepas ? <TanpaAkses /> : <Kosong judul="Sesi tidak ditemukan" pesan={PESAN_SESI_HILANG} />}
        </Bingkai>
      );
    }
    const kunci = gantiHari ? PESAN_GANTI_HARI : '';
    return (
      <LayarSesi
        key={kunciPotret} blok={potret.blok} tanggal={potret.tanggal} userId={userId} kunci={kunci}
        alasanKunci={() => kunci || (hariIniDiZona(zona) !== potret.hariKlien ? PESAN_GANTI_HARI : '')}
        onMuatJadwal={() => jadwal.refetch()} onDicabut={() => setDicabut(kunciPotret)}
      />
    );
  }

  let isi;
  if (jadwal.isError) {
    isi = <GalatKp judul="Jadwal belum bisa dimuat" pesan={uraiGalat(jadwal.error).pesan} onUlang={() => jadwal.refetch()} />;
  } else if (!jadwal.isFetchedAfterMount) {
    isi = (
      <div className="gr-sk" aria-busy="true">
        <span className="sk" style={{ height: 44, borderRadius: 12 }} />
        <span className="sk" style={{ height: 300, borderRadius: 12 }} />
      </div>
    );
  } else if (jadwal.data === null || (ditemukan && !adaRute)) {
    isi = <KeteranganPonsel />;
  } else {
    isi = <Kosong judul="Sesi tidak ditemukan" pesan="Sesi ini tidak ada di jadwal hari ini." />;
  }
  return (
    <Bingkai>
      <Kepala onKembali={kembali} />
      {isi}
    </Bingkai>
  );
};

export default IsiAbsensiPage;

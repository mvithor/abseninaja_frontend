// Isi tab kartu "Rincian": ringkasan per bulan, daftar pekan, realisasi per guru, kehadiran per kelas dan per murid. Atribut
// `data-l` dipakai gaya untuk mengubah tabel menjadi kartu baris di layar sempit.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { labelBulanLaporan, namaGuru, namaKelas, pekanTerpotong } from '../../agenda-akademik/aturanLaporanKalender.js';
import { angkaTampil, rentangTanggal, tanggalTanpaTahun } from '../../kepala-sekolah/aturanLaporanKalender.js';
import IsianTanggalString from '../../../components/forms/pemilih/IsianTanggalString.jsx';
import { ymdKeTanggal } from '../../../components/forms/pemilih/formatPemilih.js';
import Dropdown from '../../admin-sekolah/dasbor/umum/Dropdown.jsx';
import { KolomCari } from '../tampilan/Alat.jsx';
import IkonWaka from '../tampilan/IkonWaka.jsx';
import { KeadaanGagal } from '../tampilan/Keadaan.jsx';
import {
  BARIS_MURID, BARIS_PEKAN, PESAN_CARI_KOSONG, PESAN_KEHADIRAN_KOSONG, PESAN_MURID_KOSONG, PESAN_REALISASI_KOSONG, hadirTepatWaktu,
  BARIS_GURU, jumlahRendah, persenTeks, rendahRealisasi, ringkasanPenggunaan, saringGuru, saringMurid, susunRentang, tagPekan,
} from './aturanLapkal.js';
import KakiHalaman from '../tampilan/KakiHalaman.jsx';
import { potongHalaman } from '../../../components/ui/barisPerHalaman.js';
import { SelPersen, Sumber, Tag } from './Potongan.jsx';

const CATATAN_PEKAN = 'Pekan dipakai untuk keperluan lain bila agendanya meliputi sedikitnya setengah dari hari efektif pekan itu.';
const CATATAN_JP = '1 JP = satu jam pelajaran di jadwal. Hitungan memakai jadwal yang berlaku sekarang, jadi jadwal yang diubah di '
  + 'tengah semester juga mengubah hitungan tanggal sebelumnya. Urutan menurut nama guru, bukan peringkat.';
const CATATAN_HADIR = 'Hari wajib adalah hari sekolah yang harus diikuti; di rekap kelas, hari wajib semua muridnya dijumlahkan. '
  + 'Hadir berarti tepat waktu, Terlambat dihitung terpisah. Persen hadir = (Hadir + Terlambat) dibagi hari wajib. Murid yang '
  + 'masuk atau keluar di tengah semester hanya dihitung selama ia menjadi murid.';

/** `kolom`: label kepala; awalan "#" = rata kanan. */
const Tabel = ({
  judul, kolom, lebar, rapat = false, children,
}) => (
  <div className="lk-tw">
    <table className={rapat ? 'lk-tb lk-rapat' : 'lk-tb'} style={{ minWidth: lebar }}>
      <caption className="vh">{judul}</caption>
      <thead>
        <tr>
          {kolom.map((k) => {
            const kanan = k.startsWith('#');
            const teks = kanan ? k.slice(1) : k;
            return (
              <th key={k} scope="col" className={kanan ? 'lk-n' : undefined}>
                {teks === 'Rincian' ? <span className="vh">Rincian</span> : teks}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);
Tabel.propTypes = {
  judul: PropTypes.string.isRequired, kolom: PropTypes.arrayOf(PropTypes.string).isRequired, lebar: PropTypes.number.isRequired,
  rapat: PropTypes.bool, children: PropTypes.node.isRequired,
};

const N = ({ l, children }) => <td className="lk-n" data-l={l}>{children}</td>;
N.propTypes = { l: PropTypes.string.isRequired, children: PropTypes.node };

const Lagi = ({
  teks, terbuka, onKlik, nonaktif = false,
}) => (
  <button type="button" className="lk-mo" aria-expanded={terbuka} disabled={nonaktif} onClick={onKlik}>
    {teks}
    <IkonWaka nama="chev" s={16} w={2} />
  </button>
);
Lagi.propTypes = {
  teks: PropTypes.string.isRequired, terbuka: PropTypes.bool.isRequired, onKlik: PropTypes.func.isRequired, nonaktif: PropTypes.bool,
};

export const PanelBulan = ({ bulan }) => (
  <Tabel judul="Ringkasan per bulan" kolom={['Bulan', '#Jumlah pekan', '#Pekan efektif', '#Tidak efektif', '#Tatap muka', '#Hari efektif']} lebar={640}>
    {bulan.map((b) => (
      <tr key={b.bulan}>
        <th scope="row">{labelBulanLaporan(b.bulan)}</th>
        <N l="Jumlah pekan">{b.jumlah_pekan}</N>
        <N l="Pekan efektif">{b.pekan_efektif}</N>
        <N l="Tidak efektif">{b.pekan_tidak_efektif}</N>
        <N l="Tatap muka">{b.pekan_tatap_muka}</N>
        <N l="Hari efektif">{b.hari_efektif}</N>
      </tr>
    ))}
  </Tabel>
);
PanelBulan.propTypes = { bulan: PropTypes.array.isRequired };

export const PanelPekan = ({ pekan, penggunaan }) => {
  const [semua, setSemua] = useState(false);
  const tampil = semua ? pekan : pekan.slice(0, BARIS_PEKAN);
  const dipakai = ringkasanPenggunaan(penggunaan);
  return (
    <>
      <Tabel judul="Daftar pekan" kolom={['Pekan', 'Tanggal', '#Hari efektif', 'Penggunaan', 'Keterangan']} lebar={760}>
        {tampil.map((p, i) => (
          <tr key={p.mulai}>
            <th scope="row">
              <span className="lk-hp">Pekan </span>
              {i + 1}
              {p.nomor_pekan_efektif !== null && p.nomor_pekan_efektif !== undefined && <small>{`efektif ke-${p.nomor_pekan_efektif}`}</small>}
            </th>
            <td className="lk-nw lk-kt" data-l="Tanggal">
              {`${tanggalTanpaTahun(p.mulai)} sampai ${tanggalTanpaTahun(p.selesai)}`}
              {pekanTerpotong(p) && <small>sebagian di luar semester</small>}
            </td>
            <N l="Hari efektif">{p.hari_efektif}</N>
            <td data-l="Penggunaan"><Tag tag={tagPekan(p)} /></td>
            <td className="lk-kt" data-l="Keterangan">{p.keterangan?.join(', ') || '-'}</td>
          </tr>
        ))}
      </Tabel>
      {pekan.length > BARIS_PEKAN && (
        <Lagi teks={semua ? 'Ringkas daftar' : `Tampilkan semua ${pekan.length} pekan`} terbuka={semua} onKlik={() => setSemua(!semua)} />
      )}
      {dipakai && <p className="lk-fn">{`Dipakai untuk: ${dipakai}.`}</p>}
      <p className="lk-fn">{CATATAN_PEKAN}</p>
    </>
  );
};
PanelPekan.propTypes = { pekan: PropTypes.array.isRequired, penggunaan: PropTypes.object };

/** Pemilih tanggal baku repo (dilarang isian tanggal mentah), diberi ukuran rancangan lewat `.lk-tl`. */
const Tanggal = ({
  id, label, nilai, onUbah, semester,
}) => (
  <div className="lk-tl">
    <label htmlFor={id}>{label}</label>
    <IsianTanggalString
      id={id}
      nilai={nilai}
      onChange={onUbah}
      minDate={ymdKeTanggal(semester?.tanggal_mulai) ?? undefined}
      maxDate={ymdKeTanggal(semester?.tanggal_selesai) ?? undefined}
    />
  </div>
);
Tanggal.propTypes = {
  id: PropTypes.string.isRequired, label: PropTypes.string.isRequired, nilai: PropTypes.string.isRequired,
  onUbah: PropTypes.func.isRequired, semester: PropTypes.object,
};

const DRAF_KOSONG = Object.freeze({ dari: '', sampai: '' });

/** `sumber`: `{ memuat, galat, onUlang, kosong, data }`; `data` = jawaban realisasi untuk `rentang` yang berlaku. */
export const PanelGuru = ({
  sumber, semester, rentang, onRentang,
}) => {
  const [draf, setDraf] = useState(() => rentang ?? DRAF_KOSONG);
  const [galat, setGalat] = useState(null);
  const [cari, setCari] = useState('');
  const [hanyaRendah, setHanyaRendah] = useState(false);
  const [halaman, setHalaman] = useState(0);
  // Isian dipasang ulang saat dikosongkan, supaya ketikan tanggal yang tidak sah ikut hilang.
  const [versiIsian, setVersiIsian] = useState(0);

  const terapkan = () => {
    const hasil = susunRentang(draf, semester);
    setGalat(hasil.galat ?? null);
    if (hasil.rentang) {
      setHalaman(0);
      onRentang(hasil.rentang);
    }
  };
  const seluruh = () => {
    setDraf(DRAF_KOSONG);
    setGalat(null);
    setHalaman(0);
    onRentang(null);
    setVersiIsian((n) => n + 1);
  };

  return (
    <>
      <div className="lk-rt">
        <Tanggal key={`dari-${versiIsian}`} id="lk-dari" label="Dari tanggal" nilai={draf.dari} semester={semester} onUbah={(dari) => setDraf((d) => ({ ...d, dari }))} />
        <Tanggal key={`sampai-${versiIsian}`} id="lk-sampai" label="Sampai tanggal" nilai={draf.sampai} semester={semester} onUbah={(sampai) => setDraf((d) => ({ ...d, sampai }))} />
        <button type="button" className="dabt lunak" onClick={terapkan}>Terapkan</button>
        <button type="button" className="dabt polos" onClick={seluruh}>Seluruh semester</button>
      </div>
      {galat && <p className="lk-rg" role="alert"><IkonWaka nama="alert" s={14} w={2} />{galat}</p>}
      <Sumber sumber={sumber} judul="Realisasi mengajar belum bisa dimuat">
        {() => {
          const { data } = sumber;
          const t = data.total;
          const cocok = saringGuru(data.data, { cari, hanyaRendah });
          const hal = Math.min(halaman, Math.max(0, Math.ceil(cocok.length / BARIS_GURU) - 1));
          return (
            <>
              {rentang && (
                <p className="lk-rk" role="status">
                  {`Rekap ${rentangTanggal(data.dari, data.sampai)}: terlaksana ${angkaTampil(t.jp_terealisasi)} dari ${angkaTampil(t.jp_jatuh_tempo)} JP (${persenTeks(t.persen_terealisasi)}).`}
                </p>
              )}
              {data.data.length === 0 ? <p className="lk-em">{PESAN_REALISASI_KOSONG}</p> : (
                <>
                  <div className="lk-fb">
                    <KolomCari kelas="lk-cari" nilai={cari} onUbah={(v) => { setCari(v); setHalaman(0); }} petunjuk="Cari guru, mapel, atau kelas" label="Cari guru, mapel, atau kelas" />
                    <button type="button" className="lk-ch" aria-pressed={hanyaRendah} onClick={() => { setHanyaRendah(!hanyaRendah); setHalaman(0); }}>
                      <IkonWaka nama="alert" s={14} w={2} />
                      Di bawah 80%
                      <b>{jumlahRendah(data.data)}</b>
                    </button>
                  </div>
                  {cocok.length === 0 ? <p className="lk-em">{PESAN_CARI_KOSONG}</p> : (
                    <>
                      <Tabel
                        judul="Realisasi per guru, mata pelajaran, dan kelas"
                        kolom={['Guru', 'Mata pelajaran', 'Kelas', '#JP terjadwal', '#JP jatuh tempo', '#JP terlaksana', '#Terlaksana']}
                        lebar={860}
                      >
                        {potongHalaman(cocok, hal, BARIS_GURU).map((b, i) => (
                          <tr key={`${b.pegawai_id}-${b.mapel_id}-${b.kelas_id}-${i}`}>
                            <th scope="row">{namaGuru(b)}</th>
                            <td data-l="Mata pelajaran">{b.nama_mapel || '-'}</td>
                            <td className="lk-nw" data-l="Kelas">{namaKelas(b)}</td>
                            <N l="JP terjadwal">{b.jp_terjadwal}</N>
                            <N l="JP jatuh tempo">{b.jp_jatuh_tempo}</N>
                            <N l="JP terlaksana">{b.jp_terealisasi}</N>
                            <SelPersen label="Terlaksana" persen={b.persen_terealisasi} teks={persenTeks(b.persen_terealisasi)} tanda={rendahRealisasi(b)} />
                          </tr>
                        ))}
                      </Tabel>
                      <KakiHalaman total={cocok.length} halaman={hal} perHalaman={BARIS_GURU} onHalaman={setHalaman} />
                    </>
                  )}
                </>
              )}
            </>
          );
        }}
      </Sumber>
      <p className="lk-fn">{CATATAN_JP}</p>
    </>
  );
};
PanelGuru.propTypes = {
  sumber: PropTypes.object.isRequired, semester: PropTypes.object, rentang: PropTypes.object, onRentang: PropTypes.func.isRequired,
};

const KOLOM_ANGKA = ['#Hari wajib', '#Hadir', '#Terlambat', '#Izin', '#Sakit', '#Alpa', '#Lainnya', '#Tanpa catatan', '#Persen hadir'];

const AngkaHadir = ({ b }) => (
  <>
    <N l="Hari wajib">{angkaTampil(b.hari_wajib)}</N>
    <N l="Hadir">{angkaTampil(hadirTepatWaktu(b))}</N>
    <N l="Terlambat">{angkaTampil(b.terlambat)}</N>
    <N l="Izin">{angkaTampil(b.izin)}</N>
    <N l="Sakit">{angkaTampil(b.sakit)}</N>
    <N l="Alpa">{angkaTampil(b.alpa)}</N>
    <N l="Lainnya">{angkaTampil(b.lainnya)}</N>
    <N l="Tanpa catatan">{angkaTampil(b.tanpa_catatan)}</N>
    <SelPersen label="Persen hadir" persen={b.persen_hadir} teks={persenTeks(b.persen_hadir)} />
  </>
);
AngkaHadir.propTypes = { b: PropTypes.object.isRequired };

export const PanelKelas = ({ sumber, onLihat }) => (
  <Sumber sumber={sumber} judul="Kehadiran per kelas belum bisa dimuat">
    {() => (sumber.data.kelas.length === 0 ? <p className="lk-em">{PESAN_KEHADIRAN_KOSONG}</p> : (
      <>
        <Tabel judul="Rekap per kelas" kolom={['Kelas', '#Murid', ...KOLOM_ANGKA, '#Rincian']} lebar={1000} rapat>
          {sumber.data.kelas.map((k) => (
            <tr key={k.kelas_id ?? 'tanpa-kelas'}>
              <th scope="row" className="lk-nw">{namaKelas(k)}</th>
              <N l="Murid">{angkaTampil(k.jumlah_siswa)}</N>
              <AngkaHadir b={k} />
              <td className="lk-n">
                {k.kelas_id !== null && (
                  <button type="button" className="dabt lunak" aria-label={`Lihat murid ${namaKelas(k)}`} onClick={() => onLihat(k.kelas_id)}>Lihat murid</button>
                )}
              </td>
            </tr>
          ))}
        </Tabel>
        <p className="lk-fn">{CATATAN_HADIR}</p>
      </>
    ))}
  </Sumber>
);
PanelKelas.propTypes = { sumber: PropTypes.object.isRequired, onLihat: PropTypes.func.isRequired };

/**
 * Murid per halaman server. `sumber.murid` = baris yang sudah dimuat, `total` = semuanya. Permintaan hanya bertambah bila tombol
 * ditekan. `kelasOpsi` dari rekap per kelas.
 */
export const PanelMurid = ({
  sumber, kelasOpsi, kelasId, onKelas,
}) => {
  const [cari, setCari] = useState('');
  const [terbuka, setTerbuka] = useState(false);
  return (
    <>
      <div className="lk-fb">
        <div className="lk-sel">
          <Dropdown
            id="lk-kelas"
            label="Kelas"
            teks={kelasOpsi.find((k) => k.id === kelasId)?.nama ?? 'Semua kelas'}
            opsi={[{ nilai: 'semua', teks: 'Semua kelas', dipilih: kelasId === null }, ...kelasOpsi.map((k) => ({ nilai: String(k.id), teks: k.nama, dipilih: k.id === kelasId }))]}
            onPilih={(nilai) => onKelas(nilai === 'semua' ? null : Number(nilai))}
            abaikanPilihUlang
          />
        </div>
        <KolomCari kelas="lk-cari" nilai={cari} onUbah={setCari} petunjuk="Cari nama murid" label="Cari nama murid" />
      </div>
      <Sumber sumber={sumber} judul="Kehadiran per murid belum bisa dimuat">
        {() => {
          const {
            murid, total, adaLagi, memuatLagi, onLagi, galatLagi,
          } = sumber;
          // Halaman berikutnya gagal: tombol ambil diganti pesan dengan "Coba lagi" (atau hitung mundur batas laju).
          const bisaAmbil = adaLagi && !galatLagi;
          if (total === 0) return <p className="lk-em">{PESAN_MURID_KOSONG}</p>;
          const cocok = saringMurid(murid, cari);
          const tampil = terbuka || cari.trim() ? cocok : cocok.slice(0, BARIS_MURID);
          let tombol = null;
          if (!cari.trim()) {
            if (!terbuka && total > BARIS_MURID) {
              tombol = {
                teks: total <= murid.length ? `Tampilkan semua ${total} murid` : `Tampilkan ${murid.length} dari ${total} murid`,
                klik: () => setTerbuka(true),
              };
            } else if (bisaAmbil) {
              tombol = { teks: `Tampilkan murid berikutnya, sisa ${angkaTampil(total - murid.length)}`, klik: onLagi };
            } else if (total > BARIS_MURID) {
              tombol = { teks: 'Ringkas daftar', klik: () => setTerbuka(false) };
            }
          }
          return (
            <>
              {cocok.length === 0 ? <p className="lk-em">{PESAN_CARI_KOSONG}</p> : (
                <Tabel judul="Rincian per murid" kolom={['Nama murid', 'Kelas', ...KOLOM_ANGKA]} lebar={960} rapat>
                  {tampil.map((m) => (
                    <tr key={m.siswa_id}>
                      <th scope="row">{m.nama || '-'}</th>
                      <td className="lk-nw" data-l="Kelas">{namaKelas(m)}</td>
                      <AngkaHadir b={m} />
                    </tr>
                  ))}
                </Tabel>
              )}
              {cari.trim() && adaLagi && (
                <>
                  <p className="lk-fn">{`Pencarian baru mencakup ${murid.length} dari ${total} murid yang sudah dimuat.`}</p>
                  {bisaAmbil && <Lagi teks="Muat murid berikutnya" terbuka={false} nonaktif={memuatLagi} onKlik={onLagi} />}
                </>
              )}
              {tombol && <Lagi teks={tombol.teks} terbuka={terbuka && !adaLagi} nonaktif={memuatLagi} onKlik={tombol.klik} />}
              {galatLagi && (
                <KeadaanGagal judul="Murid berikutnya belum bisa dimuat" pesan={galatLagi.galat} onUlang={galatLagi.onUlang} />
              )}
              <p className="lk-fn">{CATATAN_HADIR}</p>
            </>
          );
        }}
      </Sumber>
    </>
  );
};
PanelMurid.propTypes = {
  sumber: PropTypes.object.isRequired, kelasOpsi: PropTypes.array.isRequired, kelasId: PropTypes.number, onKelas: PropTypes.func.isRequired,
};

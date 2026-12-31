// Kartu "Rincian": tab ringkasan per bulan, daftar pekan, realisasi per guru, kehadiran per kelas, dan kehadiran per murid.
// Tab hanya menata data yang diberikan halaman; tiap sumber punya keadaan memuat, galat, dan kosong sendiri.
import PropTypes from 'prop-types';
import { useState } from 'react';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import {
  RINCIAN, angkaTampil, jumlahBarisRendah, saringBarisGuru,
} from '../../aturanLaporanKalender';
import { GalatKp } from '../../desain/Kartu';
import IkonLaporan from '../IkonLaporan';
import { geserRadio } from './papanKetik';
import { TanpaDataKalender } from './KartuKalender';
import {
  Catatan, Kosong, Selanjutnya, TabelBulan, TabelGuru, TabelKelas, TabelMurid, TabelPekan,
} from './TabelKalender';

const BATAS = Object.freeze({
  pekan: 8, guru: 12, kelas: 10, murid: 12,
});
const LANGKAH = 12;

const CATATAN_PEKAN = 'Pekan efektif dipakai untuk keperluan lain bila agendanya meliputi sedikitnya setengah dari hari efektif pekan itu. Selain itu dihitung sebagai pekan tatap muka.';
const CATATAN_GURU = '1 JP = satu jam pelajaran pada jadwal. Hitungan memakai jadwal yang berlaku sekarang, jadi jadwal yang diubah di tengah semester juga mengubah hitungan tanggal sebelumnya. Urutan menurut nama, bukan peringkat.';
const CATATAN_MURID = 'Hari wajib adalah hari sekolah yang harus diikuti. Di rekap kelas, hari wajib semua muridnya dijumlahkan. Hadir adalah hadir tepat waktu, sedangkan Terlambat dihitung terpisah. Persen hadir = (Hadir + Terlambat) dibagi hari wajib. Murid yang masuk atau keluar di tengah semester hanya dihitung selama ia menjadi murid, jadi hari wajibnya bisa lebih sedikit.';

const norm = (t) => String(t ?? '').toLowerCase();

const Sumber = ({ sumber, children }) => {
  if (sumber.memuat) return <span className="sk" style={{ height: 220, borderRadius: 12 }} aria-busy="true" />;
  if (sumber.galat) return <GalatKp judul="Rincian belum bisa dimuat" pesan={sumber.galat} onUlang={sumber.onUlang} ulangDikunci={sumber.ulangDikunci} />;
  if (sumber.tanpaData) return <TanpaDataKalender />;
  return children;
};
Sumber.propTypes = { sumber: PropTypes.object.isRequired, children: PropTypes.node };

const KotakCari = ({ id, label, nilai, onUbah }) => (
  <label className="lk-sr" htmlFor={id}>
    <span className="vh">{label}</span>
    <IkonLaporan nama="search" s={18} w={1.8} />
    <input type="search" id={id} value={nilai} placeholder={label} autoComplete="off" onChange={(e) => onUbah(e.target.value)} />
  </label>
);
KotakCari.propTypes = { id: PropTypes.string.isRequired, label: PropTypes.string.isRequired, nilai: PropTypes.string.isRequired, onUbah: PropTypes.func.isRequired };

const PanelPekan = ({ baris, catatan }) => {
  const [batas, setBatas] = useState(BATAS.pekan);
  return (
    <>
      <TabelPekan baris={baris.slice(0, batas)} />
      {baris.length > batas && <Selanjutnya teks={`Tampilkan semua ${baris.length} pekan`} onKlik={() => setBatas(baris.length)} />}
      {catatan && <Catatan>{catatan}</Catatan>}
      <Catatan>{CATATAN_PEKAN}</Catatan>
    </>
  );
};
PanelPekan.propTypes = { baris: PropTypes.array.isRequired, catatan: PropTypes.string };

const teksKosongGuru = (jumlah, milikSaya) => {
  if (!milikSaya) return 'Tidak ada guru, mata pelajaran, atau kelas yang cocok.';
  return jumlah ? 'Tidak ada mata pelajaran atau kelas yang cocok.' : 'Belum ada jadwal pelajaran pada rentang ini.';
};

const PanelGuru = ({ baris, milikSaya }) => {
  const [q, setQ] = useState('');
  const [rendah, setRendah] = useState(false);
  const [batas, setBatas] = useState(BATAS.guru);
  const cocok = saringBarisGuru(baris, { q, rendah, tanpaGuru: milikSaya });
  const tampil = cocok.slice(0, batas);
  const sisa = cocok.length - tampil.length;
  return (
    <>
      <div className="lk-fb">
        <KotakCari id="lk-q" label={milikSaya ? 'Cari mata pelajaran atau kelas' : 'Cari guru, mata pelajaran, atau kelas'} nilai={q} onUbah={(v) => { setQ(v); setBatas(BATAS.guru); }} />
        <button type="button" className="lk-ch" aria-pressed={rendah} onClick={() => { setRendah(!rendah); setBatas(BATAS.guru); }}>
          <IkonLaporan nama="alr" s={14} w={2} />
          Di bawah 80% <b>{jumlahBarisRendah(baris)}</b>
        </button>
      </div>
      {cocok.length
        ? <TabelGuru baris={tampil} tanpaGuru={milikSaya} />
        : <Kosong teks={teksKosongGuru(baris.length, milikSaya)} />}
      {sisa > 0 && <Selanjutnya teks={`Tampilkan ${Math.min(LANGKAH, sisa)} baris lagi, sisa ${angkaTampil(sisa)}`} onKlik={() => setBatas(batas + LANGKAH)} />}
      <Catatan>{CATATAN_GURU}</Catatan>
    </>
  );
};
PanelGuru.propTypes = { baris: PropTypes.array.isRequired, milikSaya: PropTypes.bool };

const PanelKelas = ({
  baris, terpilih, onLihat, lengkap, pesanKosong,
}) => {
  const [batas, setBatas] = useState(BATAS.kelas);
  return (
    <>
      {baris.length === 0 && pesanKosong
        ? <Kosong teks={pesanKosong} />
        : <TabelKelas baris={baris.slice(0, batas)} terpilih={terpilih} onLihat={onLihat} lengkap={lengkap} />}
      {baris.length > batas && <Selanjutnya teks={`Tampilkan semua ${baris.length} kelas`} onKlik={() => setBatas(baris.length)} />}
      <Catatan>{CATATAN_MURID}</Catatan>
    </>
  );
};
PanelKelas.propTypes = {
  baris: PropTypes.array.isRequired, terpilih: PropTypes.number, onLihat: PropTypes.func.isRequired, lengkap: PropTypes.bool,
  pesanKosong: PropTypes.string,
};

const PanelMurid = ({
  murid, kelasOpsi, kelasId, namaKelas, onKelas, kelasTetap, lengkap,
}) => {
  const [qs, setQs] = useState('');
  const [batas, setBatas] = useState(BATAS.murid);
  const kata = norm(qs).trim();
  const cocok = kata ? murid.baris.filter((m) => norm(m.nama).includes(kata)) : murid.baris;
  const tampil = cocok.slice(0, batas);
  const sisa = (kata ? cocok.length : murid.total) - tampil.length;
  const lagi = () => {
    setBatas(batas + LANGKAH);
    if (batas + LANGKAH > murid.baris.length && murid.adaLagi) murid.onLagi();
  };
  return (
    <>
      <h3 className="lk-h3">{kelasTetap || namaKelas ? `Kelas ${kelasTetap ?? namaKelas}` : 'Semua kelas pada tingkat terpilih'}</h3>
      <div className="lk-fb">
        {!kelasTetap && (
          <div className="lk-kf">
            <Dropdown
              id="lk-kfb"
              label="Kelas"
              teks={namaKelas ?? 'Semua kelas'}
              cari
              teksCari="Cari kelas"
              opsi={[
                { nilai: '', teks: 'Semua kelas', dipilih: kelasId === null },
                ...kelasOpsi.map((k) => ({ nilai: String(k.id), teks: k.kelas, dipilih: k.id === kelasId })),
              ]}
              onPilih={(v) => { setBatas(BATAS.murid); setQs(''); onKelas(v === '' ? null : Number(v)); }}
              abaikanPilihUlang
            />
          </div>
        )}
        <KotakCari id="lk-qs" label="Cari nama murid" nilai={qs} onUbah={(v) => { setQs(v); setBatas(BATAS.murid); }} />
      </div>
      <Sumber sumber={murid}>
        {cocok.length ? <TabelMurid baris={tampil} lengkap={lengkap} /> : <Kosong teks={(!kata && murid.pesanKosong) || 'Tidak ada murid yang cocok.'} />}
        {sisa > 0 && (
          <Selanjutnya
            teks={`Tampilkan ${Math.min(LANGKAH, sisa)} murid lagi, sisa ${angkaTampil(sisa)}`}
            dikunci={murid.memuatLagi}
            onKlik={lagi}
          />
        )}
        {kata && murid.adaLagi && <Catatan>Pencarian hanya mencakup murid yang sudah dimuat. Tekan Tampilkan murid lagi untuk memuat berikutnya.</Catatan>}
        <Catatan>{CATATAN_MURID}</Catatan>
      </Sumber>
    </>
  );
};
PanelMurid.propTypes = {
  murid: PropTypes.object.isRequired, kelasOpsi: PropTypes.array.isRequired, kelasId: PropTypes.number, namaKelas: PropTypes.string, onKelas: PropTypes.func.isRequired,
  kelasTetap: PropTypes.string, lengkap: PropTypes.bool,
};

const RincianKalender = ({
  tab, onTab, bulan, pekan, guru, kelas, murid, kelasId, onKelas, onLihatMurid,
  daftarTab = RINCIAN, tanpaNamaGuru = false, atasGuru = null, catatanPekan, kelasTetap, kolomLengkap = false,
}) => {
  const namaKelas = kelasId === null ? null : kelas.baris.find((k) => k.id === kelasId)?.kelas ?? null;
  const tabMurid = tab === 'murid';
  return (
    <section className="kt lk-c" id={tabMurid ? 'lk-stu' : undefined} aria-label="Rincian">
      <div className="kx-hd">
        <div>
          <h2>Rincian</h2>
          <p className="kx-sb">Angka di balik kalender, urut menurut nama atau kelas.</p>
        </div>
      </div>
      <div className="lk-tabs lk-sm" role="tablist" aria-label="Rincian" onKeyDown={geserRadio}>
        {daftarTab.map((r) => (
          <button
            key={r.id}
            type="button"
            role="tab"
            id={`lk-t-${r.id}`}
            aria-selected={tab === r.id}
            aria-controls="lk-dp"
            tabIndex={tab === r.id ? 0 : -1}
            onClick={() => onTab(r.id)}
          >
            {r.label}
          </button>
        ))}
      </div>
      <div className="lk-tp2" id="lk-dp" role="tabpanel" aria-labelledby={`lk-t-${tab}`}>
        {tab === 'bulan' && <TabelBulan baris={bulan} />}
        {tab === 'pekan' && <PanelPekan baris={pekan} catatan={catatanPekan} />}
        {tab === 'meng' && (
          <>
            {atasGuru}
            <Sumber sumber={guru}><PanelGuru baris={guru.baris} milikSaya={tanpaNamaGuru} /></Sumber>
          </>
        )}
        {tab === 'kelas' && (
          <Sumber sumber={kelas}>
            <PanelKelas baris={kelas.baris} terpilih={kelasId} onLihat={onLihatMurid} lengkap={kolomLengkap} pesanKosong={kelas.pesanKosong} />
          </Sumber>
        )}
        {tab === 'murid' && (
          <PanelMurid
            murid={murid}
            kelasOpsi={kelas.baris}
            kelasId={kelasId}
            namaKelas={namaKelas}
            onKelas={onKelas}
            kelasTetap={kelasTetap}
            lengkap={kolomLengkap}
          />
        )}
      </div>
    </section>
  );
};

RincianKalender.propTypes = {
  tab: PropTypes.string.isRequired,
  onTab: PropTypes.func.isRequired,
  bulan: PropTypes.array.isRequired,
  pekan: PropTypes.array.isRequired,
  guru: PropTypes.object.isRequired,
  kelas: PropTypes.object.isRequired,
  murid: PropTypes.object.isRequired,
  kelasId: PropTypes.number,
  onKelas: PropTypes.func.isRequired,
  onLihatMurid: PropTypes.func.isRequired,
  daftarTab: PropTypes.array,
  tanpaNamaGuru: PropTypes.bool,
  atasGuru: PropTypes.node,
  catatanPekan: PropTypes.string,
  kelasTetap: PropTypes.string,
  kolomLengkap: PropTypes.bool,
};

export default RincianKalender;

// Pratinjau salin untuk portal Waka (rancangan .thn-d): hanya membaca. Pilih semester sumber, enam angka perkiraan,
// jadwal yang akan ditolak beserta alasannya, dan rincian per kelas. Menyalin hanya dilakukan Admin Sekolah.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../../../utils/axiosInstance.js';
import KerangkaDialog from '../../../../components/ui/Dialog.jsx';
import Ikon from '../../../../components/ui/Ikon.jsx';
import { KeadaanGagal, KeadaanKosong, Rangka } from '../../../../components/ui/Keadaan.jsx';
import Dropdown from '../../dasbor/umum/Dropdown.jsx';
import { teksAngka } from '../../data-sekolah/aturan.js';
import { angkaPratinjau, jadwalDitolak, sumberBawaan, sumberPratinjau } from '../../kalender-waktu/aturan.js';
import '../../kalender-waktu/kalenderWaktu.css';
import {
  OPSI_KUERI_PRATINJAU,
  alamatPratinjauSalin,
  kunciKueriPratinjau,
  labelSemester,
  lintasTahunAjaran,
  perluKonfirmasiLintas,
  statusPratinjau,
} from './salinSemester.js';

const ambilPratinjau = async (targetId, sumberId, signal) => {
  const response = await axiosInstance.get(alamatPratinjauSalin(targetId, sumberId), { signal });
  return response.data?.data ?? null;
};

const Isi = ({ pratinjau, sumber }) => {
  const kelas = Array.isArray(pratinjau.kelas) ? pratinjau.kelas : [];
  if (!kelas.length) {
    return (
      <KeadaanKosong
        ikon="klsg"
        judul="Belum ada yang bisa disalin"
        teks={`Semester ${labelSemester(sumber)} belum punya mata pelajaran. Pilih semester lain.`}
      />
    );
  }
  const ditolak = jadwalDitolak(pratinjau);
  return (
    <>
      <div className="wk thn-an">
        {angkaPratinjau(pratinjau).map(([label, nilai]) => (
          <div className="bm-k" key={label}><span className="bm-kl">{label}</span><b>{teksAngka(nilai)}</b></div>
        ))}
      </div>
      {(ditolak.baris.length > 0 || ditolak.selebihnya > 0) && (
        <div className="thn-bag">
          <h3>Jadwal yang akan ditolak</h3>
          <ul className="thn-tl">
            {ditolak.baris.map((b) => <li key={b.kunci}><b>{b.judul}</b><span>{b.alasan}</span></li>)}
          </ul>
          {(ditolak.terpotong || ditolak.selebihnya > 0) && (
            <p className="thn-sisa">
              {ditolak.selebihnya > 0
                ? `Masih ada ${teksAngka(ditolak.selebihnya)} jadwal ditolak lainnya yang tidak ditampilkan.`
                : 'Masih ada jadwal ditolak lainnya yang tidak ditampilkan.'}
            </p>
          )}
        </div>
      )}
      <div className="thn-bag">
        <h3>Rincian per kelas</h3>
        <table className="thn-pk">
          <thead>
            <tr><th scope="col">Kelas</th><th scope="col">Mapel</th><th scope="col">Jadwal</th><th scope="col">Ditolak</th></tr>
          </thead>
          <tbody>
            {kelas.map((k) => (
              <tr key={k.id}>
                <th scope="row">{k.nama_kelas ?? `Kelas ${k.id}`}</th>
                <td>{k.offering_akan_dibuat ?? '-'}</td>
                <td>{k.jadwal_akan_dibuat ?? '-'}</td>
                <td>{k.jadwal_akan_ditolak ?? '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};
Isi.propTypes = { pratinjau: PropTypes.object.isRequired, sumber: PropTypes.object.isRequired };

const DialogPratinjauSalin = ({ target, daftarSemester, onTutup }) => {
  const daftarSumber = sumberPratinjau(daftarSemester, target);
  const [pilihan, setPilihan] = useState('');
  const sumber = daftarSumber.find((s) => s.id === pilihan) ?? sumberBawaan(daftarSumber, target);
  const sumberId = sumber?.id ?? '';
  const kueri = useQuery({
    ...OPSI_KUERI_PRATINJAU,
    queryKey: kunciKueriPratinjau(target.id, sumberId),
    queryFn: ({ signal }) => ambilPratinjau(target.id, sumberId, signal),
    enabled: Boolean(sumberId),
  });
  const sp = statusPratinjau({
    data: kueri.data, status: kueri.status, fetchStatus: kueri.fetchStatus, error: kueri.error, sumberId,
  });
  const lintasTahun = Boolean(sumber) && perluKonfirmasiLintas({ lintasTahun: lintasTahunAjaran(target, sumber) }, sp.pratinjau);

  let isi = null;
  if (!sumber) {
    isi = <KeadaanKosong ikon="klsg" judul="Belum ada semester lain" teks="Belum ada semester lain untuk dijadikan sumber." />;
  } else if (sp.galat && !sp.memuat) {
    isi = (
      <KeadaanGagal
        judul="Pratinjau gagal dimuat"
        pesan={sp.galat.pesan}
        onUlang={sp.galat.jenis === 'BELUM_TERSEDIA' ? undefined : () => kueri.refetch()}
      />
    );
  } else if (!sp.pratinjau) {
    isi = (
      <>
        <Rangka tinggi={76} />
        <Rangka />
        <span className="vh" role="status">Memuat pratinjau</span>
      </>
    );
  } else {
    isi = <Isi pratinjau={sp.pratinjau} sumber={sumber} />;
  }

  return (
    <KerangkaDialog
      buka
      onTutup={onTutup}
      judul="Pratinjau salin"
      sub={`Tujuan: semester ${labelSemester(target)}. Data belum diubah.`}
      garis
      lebar={600}
      kelas="thn-d"
      kaki={<button type="button" className="dabt polos" onClick={onTutup}>Tutup</button>}
    >
      {sumber && (
        <div className="thn-pil">
          <span className="thn-pl">Salin dari semester</span>
          <Dropdown
            id="thn-sumber"
            label="Salin dari semester"
            teks={labelSemester(sumber)}
            opsi={daftarSumber.map((s) => ({ nilai: s.id, teks: labelSemester(s), dipilih: s.id === sumberId }))}
            onPilih={setPilihan}
            abaikanPilihUlang
          />
        </div>
      )}
      {lintasTahun && (
        <p className="thn-awas">
          <Ikon nama="alert" s={18} w={2} />
          <span>Sumber dari tahun ajaran lain. Kenaikan kelas perlu selesai lebih dulu.</span>
        </p>
      )}
      {isi}
    </KerangkaDialog>
  );
};

DialogPratinjauSalin.propTypes = {
  target: PropTypes.shape({ id: PropTypes.string.isRequired }).isRequired,
  daftarSemester: PropTypes.array.isRequired,
  onTutup: PropTypes.func.isRequired,
};

export default DialogPratinjauSalin;

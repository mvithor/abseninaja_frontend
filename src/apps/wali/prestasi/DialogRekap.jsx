import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { IconDownload } from '@tabler/icons-react';
import { ada, formatTanggal } from 'src/components/wali-mobile/mobileConfig';
import { usePrestasi } from 'src/components/wali-mobile/useMobileWali';
import { KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import axiosInstance from 'src/utils/axiosInstance';
import { rekamSesi } from 'src/utils/cacheSesi';
import { JALUR_KOP, ambilKop, siapGambar } from 'src/utils/kopLaporan';
import DialogWali from './DialogWali';
import { anakTerlibat, label } from './dataPrestasi';

/** Batas server untuk satu halaman. */
export const MAKS_REKAP = 50;

/** Rekap semester berjalan untuk dicetak atau disimpan sebagai PDF. Satu permintaan saat dibuka, satu kop per cetak. */
const DialogRekap = ({ anak, daftarAnak = [], onTutup }) => {
  const q = usePrestasi({ jenis: 'SEMUA', page: 1, q: '', limit: MAKS_REKAP }, anak);
  const total = q.data?.meta?.total ?? 0;
  const banyakAnak = daftarAnak.length > 1;
  // Kop milik sekolah satu anak: anak terpilih, atau satu-satunya anak. Rekap gabungan beberapa anak tanpa kop.
  const siswaId = anak?.siswaId || (daftarAnak.length === 1 ? daftarAnak[0].siswa_id : null);
  const [cetak, setCetak] = useState(null); // satu objek baru per klik cetak: { kop }
  const [menyiapkan, setMenyiapkan] = useState(false);
  const areaKop = useRef(null);
  const terpasang = useRef(true);

  useEffect(() => {
    terpasang.current = true;
    return () => { terpasang.current = false; };
  }, []);

  // Cetak sesudah kop tergambar di dialog dan logonya terurai.
  useEffect(() => {
    if (!cetak) return;
    siapGambar(areaKop.current?.querySelector('img')).then(() => {
      if (!terpasang.current) return;
      setMenyiapkan(false);
      window.print();
    });
  }, [cetak]);

  const mulaiCetak = async () => {
    if (!siswaId) {
      window.print();
      return;
    }
    const masihSahSesi = rekamSesi();
    setMenyiapkan(true);
    const kop = await ambilKop(axiosInstance, JALUR_KOP.wali(siswaId));
    if (terpasang.current && masihSahSesi()) setCetak({ kop });
  };

  const kop = cetak?.kop;
  return (
    <DialogWali
      buka
      onTutup={onTutup}
      kelas="prrk cetak"
      lebar={720}
      ikon={IconDownload}
      judul="Rekap prestasi"
      sub={[daftarAnak.map((a) => a.nama_siswa).join(', ')]}
      atas={kop && (
        <div className="kopc" ref={areaKop}>
          {kop.logo && <img src={kop.logo} alt="Logo sekolah" />}
          <div>
            {/* Baris kop boleh kembar, jadi kuncinya memakai urutan. */}
            {kop.baris.map((teks, urutan) => <div key={`${urutan}-${teks}`} dir="auto">{teks}</div>)}
          </div>
        </div>
      )}
      kaki={
        <>
          <button type="button" className="btn-t" onClick={onTutup}>Tutup</button>
          <button type="button" className="btn-p" onClick={mulaiCetak} disabled={!q.data?.data?.length || menyiapkan}>
            <IconDownload size={18} aria-hidden="true" />
            {menyiapkan ? 'Menyiapkan...' : 'Cetak atau simpan PDF'}
          </button>
        </>
      }
    >
      <KeadaanPantau query={q} kosong={(d) => !d?.data?.length} pesanKosong="Belum ada prestasi yang tercatat semester ini." tinggi={240}>
        {(d) => (
          <>
            <p className="prket">
              Semester berjalan · {d.data.length} prestasi
              {total > d.data.length ? ` terbaru dari ${total}` : ''}
            </p>
            <table className="prtb">
              <thead>
                <tr>
                  <th scope="col">Prestasi</th>
                  <th scope="col">Peringkat</th>
                  <th scope="col">Tingkat</th>
                  <th scope="col">Tanggal</th>
                </tr>
              </thead>
              <tbody>
                {d.data.map((p) => (
                  <tr key={p.id}>
                    <td data-l="Prestasi">
                      <b>{p.nama_prestasi}</b>
                      <small>{[p.penyelenggara, banyakAnak ? anakTerlibat(p, daftarAnak).join(', ') : ''].filter(ada).join(' · ')}</small>
                    </td>
                    <td data-l="Peringkat">{label(p.peringkat)}</td>
                    <td data-l="Tingkat">{label(p.tingkat)}</td>
                    <td data-l="Tanggal">{ada(p.tanggal_pencapaian) ? formatTanggal(p.tanggal_pencapaian) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </KeadaanPantau>
    </DialogWali>
  );
};

DialogRekap.propTypes = { anak: PropTypes.object, daftarAnak: PropTypes.array, onTutup: PropTypes.func.isRequired };

export default DialogRekap;

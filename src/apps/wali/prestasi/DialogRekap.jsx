import PropTypes from 'prop-types';
import { IconDownload } from '@tabler/icons-react';
import { ada, formatTanggal } from 'src/components/wali-mobile/mobileConfig';
import { usePrestasi } from 'src/components/wali-mobile/useMobileWali';
import { KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import DialogWali from './DialogWali';
import { anakTerlibat, label } from './dataPrestasi';

/** Batas server untuk satu halaman. */
export const MAKS_REKAP = 50;

/** Rekap semester berjalan untuk dicetak atau disimpan sebagai PDF. Satu permintaan saat dibuka. */
const DialogRekap = ({ anak, daftarAnak = [], onTutup }) => {
  const q = usePrestasi({ jenis: 'SEMUA', page: 1, q: '', limit: MAKS_REKAP }, anak);
  const total = q.data?.meta?.total ?? 0;
  const banyakAnak = daftarAnak.length > 1;
  return (
    <DialogWali
      buka
      onTutup={onTutup}
      kelas="prrk cetak"
      lebar={720}
      ikon={IconDownload}
      judul="Rekap prestasi"
      sub={[daftarAnak.map((a) => a.nama_siswa).join(', ')]}
      kaki={
        <>
          <button type="button" className="btn-t" onClick={onTutup}>Tutup</button>
          <button type="button" className="btn-p" onClick={() => window.print()} disabled={!q.data?.data?.length}>
            <IconDownload size={18} aria-hidden="true" />
            Cetak atau simpan PDF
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

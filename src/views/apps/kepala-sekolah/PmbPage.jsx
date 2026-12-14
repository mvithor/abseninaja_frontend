// PMB menurut rancangan: hitungan periode yang sedang berlaku, satu panggilan. Gelombang bertanggal dan berkuota,
// kelengkapan per jenis dokumen, perlu perhatian, dan pendaftar per hari menunggu K3; kepala sekolah tidak mengingatkan
// panitia. "Unduh" berisi hitungan yang tampil saja.
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import { picuUnduhBlob } from 'src/utils/unduhBerkas';
import { OPSI_KUERI, ambilPmb, kunciPmb, pesanGalatKueri } from 'src/apps/kepala-sekolah/apiKepalaSekolah';
import { namaGelombang, namaPeriode, susunPmb } from 'src/apps/kepala-sekolah/aturanKepalaSekolah';
import { useArahkanBilaTerlarang, usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import KartuDashboard from 'src/apps/kepala-sekolah/desain/KartuDashboard';
import { csvPmb } from 'src/apps/kepala-sekolah/ringkasan/aturanRingkasan';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/pm.css';
import 'src/apps/kepala-sekolah/desain/kg-tabel.css';

export const PESAN_PMB_KOSONG = 'Tidak ada periode PMB yang sedang berlaku';

const RUPA = {
  'Total pendaftar': ['userp', 'm'], 'Menunggu verifikasi': ['clock', 'w'], Diterima: ['okc', 's'],
  Disetujui: ['okc', 's'], Menunggu: ['clock', 'w'], 'Perlu perbaikan': ['alc', 'r'],
};

const Angka = ({ nilai, label }) => (
  <div className="kx-bx1">
    <span className="l"><span className={`ti ${RUPA[label]?.[1] ?? 'm'}`}><Ikon nama={RUPA[label]?.[0] ?? 'info'} w={1.9} /></span>{label}</span>
    <b>{nilai ?? '-'}</b>
  </div>
);
Angka.propTypes = { nilai: PropTypes.number, label: PropTypes.string.isRequired };

const Judul = ({ id, children }) => <h3 id={id} style={{ margin: '24px 0 12px' }}>{children}</h3>;
Judul.propTypes = { id: PropTypes.string.isRequired, children: PropTypes.node.isRequired };

export const PmbPage = () => {
  const { userId } = usePenggunaKepsek();
  const pmb = useQuery({
    queryKey: kunciPmb(userId),
    queryFn: ({ signal }) => ambilPmb(axiosInstance, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI,
  });
  useArahkanBilaTerlarang(pmb.error);
  const isi = pmb.data ? susunPmb(pmb.data) : null;

  const unduh = () => {
    const teks = csvPmb({
      periode: namaPeriode(isi.periode), total: isi.total, menunggu: isi.menunggu, diterima: isi.diterima, berkas: isi.berkas,
      gelombang: isi.gelombang.map((g, urut) => ({ nama: namaGelombang(g, urut), total: Number.isFinite(g?.total_pendaftar) ? g.total_pendaftar : null })),
    });
    // Tanda urutan byte di depan supaya spreadsheet membaca UTF-8.
    picuUnduhBlob(new Blob([String.fromCharCode(0xFEFF), teks], { type: 'text/csv;charset=utf-8' }), 'pmb.csv');
  };

  return (
    <HalamanKepsek judul="PMB" keterangan="Ringkasan penerimaan murid baru" kelas="kg-hal">
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">Penerimaan Murid Baru</h1>
            <div className="kx-sub"><span>Penerimaan murid baru pada periode yang sedang berlaku</span></div>
          </div>
          <div className="kx-acts">
            <button type="button" className="btn" disabled={!isi?.aktif} onClick={unduh}><Ikon nama="dl" s={18} />Unduh</button>
          </div>
        </div>

        <KartuDashboard
          judul={isi?.aktif ? namaPeriode(isi.periode) : 'Periode PMB'}
          kelas="pm-card"
          meta={pmb.data?.meta}
          memuat={pmb.isLoading}
          galat={pesanGalatKueri(pmb)}
          onUlang={() => pmb.refetch()}
          hasilTersimpan={Boolean(pmb.data)}
          tinggiMuat={300}
        >
          {isi && !isi.aktif && (
            <div className="kx-ok"><span className="ico"><Ikon nama="cal" s={22} w={1.8} /></span><Typography variant="body1">{PESAN_PMB_KOSONG}</Typography></div>
          )}
          {isi?.aktif && (
            <>
              <section aria-labelledby="pmb-pendaftar">
                <Judul id="pmb-pendaftar">Pendaftar</Judul>
                <div className="kx-bxs">
                  <Angka nilai={isi.total} label="Total pendaftar" />
                  <Angka nilai={isi.menunggu} label="Menunggu verifikasi" />
                  <Angka nilai={isi.diterima} label="Diterima" />
                </div>
              </section>
              <section aria-labelledby="pmb-berkas">
                <Judul id="pmb-berkas">Kelengkapan berkas</Judul>
                <div className="kx-bxs">
                  {isi.berkas.map((b) => <Angka key={b.kunci} nilai={b.nilai} label={b.label} />)}
                </div>
              </section>
              <section aria-labelledby="pmb-gelombang">
                <Judul id="pmb-gelombang">Per gelombang</Judul>
                {isi.gelombang.length === 0 ? (
                  <p className="kx-fo">Belum ada gelombang pada periode ini.</p>
                ) : (
                  <TableContainer sx={{ overflowX: 'hidden' }}>
                    <Table size="small" sx={{ tableLayout: 'fixed' }} aria-label="Pendaftar per gelombang">
                      <TableHead>
                        <TableRow>
                          <TableCell>Gelombang</TableCell>
                          <TableCell align="right">Pendaftar</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {isi.gelombang.map((g, urut) => (
                          <TableRow key={g?.id ?? urut}>
                            <TableCell sx={{ overflowWrap: 'anywhere' }}>{namaGelombang(g, urut)}</TableCell>
                            <TableCell align="right">{Number.isFinite(g?.total_pendaftar) ? g.total_pendaftar : '-'}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </section>
            </>
          )}
        </KartuDashboard>
      </div>
    </HalamanKepsek>
  );
};

export default PmbPage;

import PropTypes from 'prop-types';
import { IconChartBar, IconStar, IconTrophy } from '@tabler/icons-react';
import Info from 'src/apps/wali/dasbor/Info';
import { isJuara, tingkatTertinggi } from './dataPrestasi';

const SUMBER = 'Data prestasi sekolah';

const Kotak = ({ kelas, ikon, judul, angka, sub, info }) => {
  const Ikon = ikon;
  return (
    <div className={`izst has-inf ${kelas}`}>
      <span className="bx"><Ikon size={22} stroke={1.6} aria-hidden="true" /></span>
      <div>
        <span className="lb">{judul}</span>
        <b>{angka}</b>
        <small>{sub}</small>
      </div>
      <Info judul={judul} sumber={SUMBER} teks={info} />
    </div>
  );
};
Kotak.propTypes = { kelas: PropTypes.string, ikon: PropTypes.elementType.isRequired, judul: PropTypes.string.isRequired, angka: PropTypes.node, sub: PropTypes.node, info: PropTypes.string.isRequired };

/**
 * Ringkasan semester berjalan. "Tingkat tertinggi" hanya dihitung bila `daftar` memuat SEMUA prestasi (server membagi
 * halaman per 10); bila belum lengkap kotaknya disembunyikan, bukan diisi angka yang mungkin salah.
 */
const Ringkasan = ({ jumlah, daftar }) => {
  const akademik = jumlah?.AKADEMIK ?? 0;
  const non = jumlah?.NON_AKADEMIK ?? 0;
  const total = akademik + non;
  const lengkap = total > 0 && Array.isArray(daftar) && daftar.length >= total;
  const tertinggi = lengkap ? tingkatTertinggi(daftar) : '';
  return (
    <section className={`kt izsum prsum${tertinggi ? '' : ' dua'}`} aria-label="Ringkasan prestasi">
      <Kotak
        kelas="prj"
        ikon={IconTrophy}
        judul="Prestasi tercatat"
        angka={total}
        sub="semester ini"
        info="Jumlah prestasi yang dicatat sekolah pada semester berjalan dan melibatkan anak. Lomba beregu dihitung satu."
      />
      <Kotak
        kelas="pra"
        ikon={IconChartBar}
        judul="Akademik"
        angka={akademik}
        sub={`non-akademik ${non}`}
        info="Pembagian menurut jenis yang dipilih sekolah saat mencatat prestasi."
      />
      {tertinggi && (
        <Kotak
          kelas="prt"
          ikon={IconStar}
          judul="Tingkat tertinggi"
          angka={<span className="prtk">{tertinggi}</span>}
          sub={`${daftar.filter((p) => isJuara(p.peringkat)).length} kali juara`}
          info="Tingkat paling tinggi dari semua prestasi pada semester ini. Urutannya Sekolah, Kecamatan, Kabupaten atau Kota, Provinsi, Nasional, Internasional."
        />
      )}
    </section>
  );
};

Ringkasan.propTypes = { jumlah: PropTypes.object, daftar: PropTypes.array };

export default Ringkasan;

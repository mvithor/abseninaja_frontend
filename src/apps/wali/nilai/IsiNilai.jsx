import { useId } from 'react';
import PropTypes from 'prop-types';
import { IconAlertTriangle, IconChartBar, IconCheck, IconHelpCircle, IconMinus } from '@tabler/icons-react';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import Info from 'src/apps/wali/dasbor/Info';
import { asalTugas, judulPenilaian, ringkasNilai, tandaNilai, urutkanNilai } from './dataNilai';

const SUMBER = 'Penilaian guru';

const IKON_TANDA = { hadir: IconCheck, alpa: IconAlertTriangle, '': IconMinus };

export const TandaNilai = ({ baris }) => {
  const { kelas, label } = tandaNilai(baris);
  const Ikon = IKON_TANDA[kelas];
  return (
    <span className={`tg ${kelas}`}>
      <Ikon size={14} stroke={2} aria-hidden="true" />
      {label}
    </span>
  );
};
TandaNilai.propTypes = { baris: PropTypes.object.isRequired };

/** Pilihan bergaya rancangan: dropdown bersama, lebar dan tinggi diatur `.nlsl`. */
export const PilihanRancangan = ({ label, nilai, onUbah, opsi }) => {
  const id = useId();
  return (
    <div className="nlsl">
      <Dropdown
        id={id}
        label={label}
        teks={opsi.find((o) => o.nilai === nilai)?.label ?? label}
        opsi={opsi.map((o) => ({ nilai: o.nilai, teks: o.label, dipilih: o.nilai === nilai }))}
        onPilih={onUbah}
        abaikanPilihUlang
      />
    </div>
  );
};
PilihanRancangan.propTypes = { label: PropTypes.string.isRequired, nilai: PropTypes.string.isRequired, onUbah: PropTypes.func.isRequired, opsi: PropTypes.array.isRequired };

const Angka = ({ baris }) => {
  const { nilai, keterangan } = baris;
  const rendah = keterangan === 'Tidak Lulus';
  return (
    <span className={`nlc${rendah ? ' low' : nilai == null ? ' none' : ''}`}>
      <span>
        {rendah && <IconAlertTriangle size={14} stroke={2} aria-hidden="true" />}
        {nilai ?? '–'}
      </span>
    </span>
  );
};
Angka.propTypes = { baris: PropTypes.object.isRequired };

const Kotak = ({ nada = '', ikon, label, angka, sub, info }) => {
  const Ikon = ikon;
  return (
    <div className={`nlst has-inf${nada ? ` ${nada}` : ''}`}>
      <span className="bx"><Ikon size={22} stroke={1.6} aria-hidden="true" /></span>
      <div>
        <span className="lb">{label}</span>
        <b>{angka}</b>
        <small>{sub}</small>
      </div>
      <Info judul={label} sumber={SUMBER} teks={info} />
    </div>
  );
};
Kotak.propTypes = { nada: PropTypes.string, ikon: PropTypes.elementType.isRequired, label: PropTypes.string.isRequired, angka: PropTypes.node, sub: PropTypes.node, info: PropTypes.string.isRequired };

/** Ringkasan dan daftar nilai satu jenis penilaian, mengikuti kartu "Rekap semester" rancangan. */
const IsiNilai = ({ hasil, kategori, semester, urut, onUrut, redup = false }) => {
  const baris = hasil.data;
  const r = ringkasNilai(baris);
  const judul = judulPenilaian(kategori, hasil.meta);
  const tampil = urutkanNilai(baris, urut);
  return (
    <div className="nlisi" style={{ opacity: redup ? 0.6 : 1 }} aria-busy={redup}>
      <div className="kt nlsum">
        <Kotak
          ikon={IconChartBar}
          label="Rata-rata"
          angka={r.rata ?? '–'}
          sub={`${r.terisi} dari ${r.total} mapel bernilai`}
          info="Rata-rata sederhana nilai semua mata pelajaran yang sudah bernilai pada penilaian yang dipilih. Bukan nilai rapor."
        />
        <Kotak
          nada="ok"
          ikon={IconCheck}
          label="Mencapai KKTP"
          angka={r.tercapai}
          sub="mata pelajaran"
          info="Jumlah mata pelajaran yang nilainya sama dengan atau di atas KKTP penilaian itu. Yang belum dinilai tidak dihitung."
        />
        <Kotak
          nada={r.dibawah ? 'low' : ''}
          ikon={IconAlertTriangle}
          label="Di bawah KKTP"
          angka={r.dibawah}
          sub={r.dibawah ? 'perlu didampingi' : 'mata pelajaran'}
          info="Jumlah mata pelajaran yang nilainya kurang dari KKTP penilaian itu."
        />
      </div>

      <section className="kt nlrk has-inf" aria-labelledby="h-nl">
        <div className="kt-h nlh">
          <div>
            <h2 id="h-nl">{judul}</h2>
            <div className="ket">Semester {semester}</div>
          </div>
          <PilihanRancangan
            label="Urutkan"
            nilai={urut}
            onUbah={onUrut}
            opsi={[{ nilai: 'mapel', label: 'Urut daftar sekolah' }, { nilai: 'rendah', label: 'Nilai terendah dulu' }]}
          />
        </div>
        <Info
          judul={judul}
          sumber={SUMBER}
          teks="Tiap angka adalah nilai penilaian yang dipilih di atas. KKTP mengikuti yang diatur guru pada penilaian itu."
        />
        <div className="nltw">
          <table className="nltb">
            <caption className="vh">{`Nilai ${judul} per mata pelajaran, semester ${semester}`}</caption>
            <thead>
              <tr>
                <th scope="col">Mata pelajaran</th>
                <th scope="col">KKTP</th>
                <th scope="col">Nilai</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {tampil.map((b) => (
                <tr key={b.offering_id}>
                  <th scope="row">
                    {b.mata_pelajaran}
                    {asalTugas(b) && <div className="nlkktp">{asalTugas(b)}</div>}
                  </th>
                  <td>{b.kkm ?? '–'}</td>
                  <td><Angka baris={b} /></td>
                  <td><TandaNilai baris={b} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="nlcards">
          {tampil.map((b) => (
            <li key={b.offering_id}>
              <div className="ch">
                <div>
                  <h3>{b.mata_pelajaran}</h3>
                  {asalTugas(b) && <p className="nlkktp">{asalTugas(b)}</p>}
                  <TandaNilai baris={b} />
                </div>
                <div className="ak">
                  <small>Nilai</small>
                  <b>{b.nilai ?? '–'}</b>
                </div>
              </div>
              <p className="nlkktp">KKTP {b.kkm ?? '–'}</p>
            </li>
          ))}
        </ul>
        <p className="nlnote">
          <IconHelpCircle size={16} aria-hidden="true" />
          <span>Rata-rata di ringkasan dihitung sederhana dari mata pelajaran yang sudah bernilai, bukan nilai rapor.</span>
        </p>
      </section>
    </div>
  );
};

IsiNilai.propTypes = {
  hasil: PropTypes.shape({ data: PropTypes.array.isRequired, meta: PropTypes.object }).isRequired,
  kategori: PropTypes.string.isRequired,
  semester: PropTypes.string.isRequired,
  urut: PropTypes.string.isRequired,
  onUrut: PropTypes.func.isRequired,
  redup: PropTypes.bool,
};

export default IsiNilai;

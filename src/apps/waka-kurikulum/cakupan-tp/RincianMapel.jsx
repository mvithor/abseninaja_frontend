// Kolom kanan: angka satu pengampu dan daftar TP-nya per bab. Daftar TP diambil hanya untuk mapel kelas yang dipilih.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import { OPSI_KUERI_LAPORAN_KALENDER } from '../../agenda-akademik/apiLaporanKalender.js';
import { useArahkanBilaTerlarang } from '../../kepala-sekolah/usePenggunaKepsek.js';
import Ikon from '../tampilan/IkonWaka.jsx';
import { AvatarGuru } from '../tampilan/Alat.jsx';
import { KeadaanGagal, KeadaanKosong, Rangka } from '../tampilan/Keadaan.jsx';
import { ambilRincian, kunciRincian } from './apiCakupanTp.js';
import { adaTp, kelompokBab, rentangTp } from './aturanCakupanTp.js';
import { Batang } from './DaftarMapel.jsx';

const Catatan = ({ ikon, children }) => (
  <p className="cp-catat">
    <Ikon nama={ikon} />
    <span>{children}</span>
  </p>
);
Catatan.propTypes = { ikon: PropTypes.string.isRequired, children: PropTypes.node.isRequired };

export const DaftarTp = ({ tp }) => {
  const [saring, setSaring] = useState('semua');
  const sudah = tp.filter((t) => t.jumlah_pertemuan > 0).length;
  const bab = kelompokBab(tp, saring);
  return (
    <>
      <div className="cp-seg" role="group" aria-label="Saring TP">
        {[['semua', 'Semua', tp.length], ['belum', 'Belum', tp.length - sudah], ['sudah', 'Sudah', sudah]].map(([nilai, label, jumlah]) => (
          <button key={nilai} type="button" aria-pressed={saring === nilai} onClick={() => setSaring(nilai)}>
            {label}
            <small>{jumlah}</small>
          </button>
        ))}
      </div>
      {bab.map((b) => (
        <section key={b.nama} className="cp-bab">
          <h4>
            <span>{b.nama}</span>
            <small className={b.ada === b.jumlah ? 'penuh' : undefined}>
              {b.ada === b.jumlah && <Ikon nama="check" s={14} w={2.4} />}
              {`${b.ada} dari ${b.jumlah}`}
            </small>
          </h4>
          <ul>
            {b.tampil.map((t) => (
              <li key={t.id}>
                <i className={`cp-td${t.jumlah_pertemuan > 0 ? ' ya' : ''}`} aria-hidden="true">
                  {t.jumlah_pertemuan > 0 && <Ikon nama="check" s={12} w={3} />}
                </i>
                <b>{t.kode}</b>
                <span>{t.rumusan}</span>
                {t.jumlah_pertemuan > 0 ? (
                  <em className="cp-ya">
                    {`${t.jumlah_pertemuan} pertemuan`}
                    <small>{rentangTp(t)}</small>
                  </em>
                ) : <em><span className="cp-chip">Belum</span></em>}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!bab.length && <p className="wcat">{saring === 'sudah' ? 'Belum ada TP yang tercatat di jurnal.' : 'Semua TP sudah tercatat di jurnal.'}</p>}
    </>
  );
};
DaftarTp.propTypes = { tp: PropTypes.array.isRequired };

const RincianMapel = ({ baris, userId, semesterId, onKembali }) => {
  const { pengampu } = baris;
  const berTp = adaTp(pengampu);
  const kueri = useQuery({
    queryKey: kunciRincian(userId, semesterId, baris.offeringId),
    queryFn: ({ signal }) => ambilRincian(axiosInstance, { semesterId, offeringId: baris.offeringId }, signal),
    enabled: Boolean(userId && semesterId && berTp),
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });
  useArahkanBilaTerlarang(kueri.isError ? kueri.error : null);
  const tp = kueri.data?.pengampu.find((g) => g.guru_id === pengampu.guru_id)?.tp;

  let daftar;
  if (!berTp) {
    daftar = <KeadaanKosong ikon="info" judul="Belum ada TP" teks="Daftar TP mapel ini belum disusun di LAD, jadi belum bisa dihitung." />;
  } else if (kueri.isError) {
    daftar = <KeadaanGagal judul="Daftar TP belum bisa dimuat" pesan={kueri.error?.message} onUlang={() => kueri.refetch()} />;
  } else if (tp) daftar = <DaftarTp key={baris.kunci} tp={tp} />;
  else if (kueri.data) daftar = <p className="wcat">Daftar TP mapel ini belum dapat dimuat.</p>;
  else {
    daftar = (
      <div className="wskl">
        <Rangka />
        <Rangka />
        <Rangka />
        <span className="vh" role="status">Memuat daftar TP</span>
      </div>
    );
  }

  return (
    <>
      <button type="button" className="dabt polos cp-bl" onClick={onKembali}>
        <Ikon nama="kiri" w={1.8} />
        Kembali ke daftar
      </button>
      <div className="cp-rh">
        <div>
          <h2 tabIndex={-1}>{baris.mapel}</h2>
          <p>{`Kelas ${baris.kelas}`}</p>
        </div>
        <div className="cp-gr">
          <AvatarGuru nama={pengampu.nama} />
          <span>
            <b>{pengampu.nama}</b>
            <small>Guru pengampu</small>
          </span>
        </div>
      </div>
      <dl className="cp-3">
        <div>
          <dt>TP tercatat</dt>
          <dd>{berTp ? `${pengampu.tercakup} dari ${pengampu.jumlah_tp}` : 'Belum ada TP'}</dd>
          {berTp && <Batang bagian={pengampu.tercakup} semua={pengampu.jumlah_tp} />}
        </div>
        <div>
          <dt>Pertemuan berjurnal</dt>
          <dd>{pengampu.pertemuan_total ?? '-'}</dd>
        </div>
        <div>
          <dt>Jurnal tanpa TP</dt>
          <dd>{pengampu.jurnal_tanpa_tp ?? '-'}</dd>
        </div>
      </dl>
      {berTp && pengampu.tercakup === pengampu.jumlah_tp && <Catatan ikon="check">Semua TP mapel ini sudah tercatat di jurnal.</Catatan>}
      {berTp && pengampu.pertemuan_total > 0 && pengampu.jurnal_tanpa_tp === pengampu.pertemuan_total && (
        <Catatan ikon="info">{`${pengampu.pertemuan_total} pertemuan sudah berjurnal, tetapi belum satu pun menandai TP.`}</Catatan>
      )}
      {daftar}
    </>
  );
};
RincianMapel.propTypes = {
  baris: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  semesterId: PropTypes.string,
  onKembali: PropTypes.func.isRequired,
};

export default RincianMapel;

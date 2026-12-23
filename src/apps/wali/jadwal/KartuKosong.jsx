import PropTypes from 'prop-types';

/** Kartu keadaan kosong satu tab jadwal. */
const KartuKosong = ({ ikon, judul, teks }) => {
  const Ikon = ikon;
  return (
    <section className="kt">
      <div className="kosong">
        <span className="ki"><Ikon size={22} stroke={1.8} aria-hidden="true" /></span>
        <b>{judul}</b>
        <span>{teks}</span>
      </div>
    </section>
  );
};
KartuKosong.propTypes = { ikon: PropTypes.elementType.isRequired, judul: PropTypes.string.isRequired, teks: PropTypes.string.isRequired };

export default KartuKosong;

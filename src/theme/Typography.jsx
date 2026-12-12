// Font dashboard dan seluruh aplikasi: sans-serif bawaan sistem.
// Jangan menyebut Poppins di sini. Poppins hanya milik landing (src/views/landing,
// dimuat oleh LandingLayout dengan tema sendiri). Tautan font itu bertahan di <head>
// selama sesi SPA, jadi bila tema aplikasi menyebut Poppins, dashboard ikut berganti
// font setelah pengguna membuka landing. Uji: src/theme/typography.test.js.
const typography = {
    fontFamily: "sans-serif",
    h1: {
      fontWeight: 600,
      fontSize: '2.25rem',
      lineHeight: '2.75rem',
    },
    h2: {
      fontWeight: 600,
      fontSize: '1.875rem',
      lineHeight: '2.25rem',
    },
    h3: {
      fontWeight: 600,
      fontSize: '1.5rem',
      lineHeight: '1.75rem',
    },
    h4: {
      fontWeight: 600,
      fontSize: '1.3125rem',
      lineHeight: '1.75rem', // 28px: ruang untuk nama bergelar yang terbungkus dua baris
    },
    h5: {
      fontWeight: 600,
      fontSize: '1.125rem',
      lineHeight: '1.6rem',
    },
    h6: {
      fontWeight: 600,
      fontSize: '1rem',
      lineHeight: '1.375rem', // 22px
    },
    button: {
      textTransform: 'capitalize',
      fontWeight: 400,
    },
    body1: {
      fontSize: '0.875rem',
      fontWeight: 400,
      lineHeight: '1.334rem',
    },
    // Batas minimum teks 13px (design system): body2 & caption naik dari 12px.
    body2: {
      fontSize: '0.8125rem',
      letterSpacing: '0rem',
      fontWeight: 400,
      lineHeight: '1.1875rem',
    },
    caption: {
      fontSize: '0.8125rem',
      lineHeight: '1.1875rem',
    },
    subtitle1: {
      fontSize: '0.875rem',
      fontWeight: 400,
    },
    subtitle2: {
      fontSize: '0.875rem',
      fontWeight: 400,
    },
  };
  
  export default typography;
  
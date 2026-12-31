import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { pilihTampilan } from '../../../../store/customizer/tampilanPeran.js';
import { Link } from 'react-router-dom';
import { styled } from '@mui/material';
import LogoAbseninaja from './LogoAbseninaja';

const Header = styled('header')({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: '80px',
  padding: '12px',
});

const LogoWrapper = styled(Link)({
  display: 'flex',
  alignItems: 'center',
  height: '32px',
  textDecoration: 'none',
});

const Logo = ({ ciut = false }) => {
  const customizer = useSelector(pilihTampilan);

  return (
    <Header>
      <LogoWrapper to="/">
        <LogoAbseninaja ciut={ciut} putih={customizer.activeMode === 'dark'} />
      </LogoWrapper>
    </Header>
  );
};

Logo.propTypes = { ciut: PropTypes.bool };

export default Logo;
import React from 'react';
import PropTypes from 'prop-types';
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { pilihTampilan } from '../../../../../store/customizer/tampilanPeran.js';
import { useLocation } from 'react-router-dom';
import {
  Box,
  ListItemIcon,
  ListItem,
  Collapse,
  styled,
  ListItemText,
} from '@mui/material';
import NavItem from '../NavItem';
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react';

// Komponen gaya di luar render (lihat catatan di NavItem): nilai yang berubah dikirim sebagai prop.
const PROP_GAYA = ['radius', 'nivel', 'terbuka', 'aktifPath'];

const ListItemStyled = styled(ListItem, {
  shouldForwardProp: (prop) => !PROP_GAYA.includes(prop),
})(({ theme, radius, nivel, terbuka, aktifPath }) => ({
  marginBottom: '2px',
  padding: 0,
  paddingLeft: 0,
  whiteSpace: 'nowrap',
  borderRadius: `${radius}px`,
  backgroundColor: terbuka && nivel < 2 ? theme.palette.primary.main : '',
  '&:hover': {
    backgroundColor: aktifPath || terbuka ? theme.palette.primary.main : theme.palette.primary.light,
    color: aktifPath || terbuka ? theme.palette.primary.contrastText : theme.palette.primary.main,
  },
  color:
    terbuka && nivel < 2
      ? theme.palette.primary.contrastText
      : nivel > 1 && terbuka
      ? theme.palette.primary.main
      : theme.palette.text.secondary,
}));

// FC Component For Dropdown Menu
const NavCollapse = ({ menu, level, pathWithoutLastPart, pathDirect, onClick, hideMenu }) => {
  const customizer = useSelector(pilihTampilan);
  const Icon = menu.icon;
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const menuIcon =
    level > 1
      ? <Icon stroke={1.5} size="1rem" aria-hidden="true" />
      : <Icon stroke={1.5} size="1.3rem" aria-hidden="true" />;

  const handleClick = () => {
    setOpen(!open);
  };

  // Grup terbuka bila rute sekarang adalah salah satu anaknya. Hanya nilai boolean ini (bukan rujukan `menu.children`)
  // yang menjadi dependensi: daftar anak disusun ulang tiap kali menu disaring (mis. fiturAktif dari /konteks berubah),
  // dan itu tidak boleh menutup grup yang dibuka pengguna di rute yang sama.
  const adaAnakAktif = (menu.children ?? []).some((item) => item.href === pathname);
  const pathSebelumnya = React.useRef(null);
  React.useEffect(() => {
    const pindahRute = pathSebelumnya.current !== pathname;
    pathSebelumnya.current = pathname;
    if (pindahRute) setOpen(adaAnakAktif);
    else if (adaAnakAktif) setOpen(true);
  }, [pathname, adaAnakAktif]);

  // If Menu has Children
  const submenus = menu.children?.map((item) => {
    if (item.children) {
      return (
        <NavCollapse
          key={item.id}
          menu={item}
          level={level + 1}
          pathWithoutLastPart={pathWithoutLastPart}
          pathDirect={pathDirect}
          hideMenu={hideMenu}
          onClick={onClick}
        />
      );
    } else {
      return (
        <NavItem
          key={item.id}
          item={item}
          level={level + 1}
          pathDirect={pathDirect}
          hideMenu={hideMenu}
          onClick={onClick}
        />
      );
    }
  });

  return (
    <React.Fragment key={menu.id}>
      <ListItemStyled
        component="li"
        radius={customizer.borderRadius}
        nivel={level}
        terbuka={open}
        aktifPath={pathname.includes(menu.href)}
      >
        <Box
          onClick={handleClick}
          role="button"
          tabIndex={0}
          aria-expanded={open}
          // Sidebar ringkas menyembunyikan teks: nama aksesibel tetap ada.
          aria-label={hideMenu ? menu.title : undefined}
          data-nav-id={menu.id}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') handleClick();
          }}
          sx={{
            display: 'flex',
            alignItems: 'center',
            width: '100%',
            padding: '8px 10px',
            paddingLeft: hideMenu ? '10px' : level > 2 ? `${level * 15}px` : '10px',
            backgroundColor: 'inherit',
            color: 'inherit',
            borderRadius: `${customizer.borderRadius}px`,
            cursor: 'pointer',
          }}
        >
          <ListItemIcon
            sx={{
              minWidth: '36px',
              p: '3px 0',
              color: 'inherit',
            }}
          >
            {menuIcon}
          </ListItemIcon>
          <ListItemText color="inherit">
            {hideMenu ? '' : <>{menu.title}</>}
          </ListItemText>
          {!open ? <IconChevronDown size="1rem" aria-hidden="true" /> : <IconChevronUp size="1rem" aria-hidden="true" />}
        </Box>
      </ListItemStyled>
      <Collapse in={open} timeout="auto" unmountOnExit>
        {submenus}
      </Collapse>
    </React.Fragment>
  );
};

NavCollapse.propTypes = {
  menu: PropTypes.object,
  level: PropTypes.number,
  pathDirect: PropTypes.any,
  pathWithoutLastPart: PropTypes.any,
  hideMenu: PropTypes.any,
  onClick: PropTypes.func,
};

export default NavCollapse;

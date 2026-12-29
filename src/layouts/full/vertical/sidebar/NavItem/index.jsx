import PropTypes from 'prop-types';
import { NavLink } from 'react-router-dom';
import {
  ListItemIcon,
  ListItem,
  List,
  styled,
  ListItemText,
  Chip,
  useTheme,
  Typography,
} from '@mui/material';
import { useSelector } from 'react-redux';
import { pilihTampilan } from '../../../../../store/customizer/tampilanPeran.js';
import React from 'react';

// Komponen gaya dan pembungkus tautan SENGAJA berada di luar render: tipe komponen yang dibuat ulang di dalam render
// membuat React melepas dan memasang ulang node tautan pada setiap render (fokus papan ketik hilang). Nilai yang berubah
// dikirim sebagai prop, bukan lewat penutup (closure).
const PROP_GAYA = ['radius', 'nivel', 'aktif', 'sempit', 'adaHref'];

const ListItemStyled = styled(ListItem, {
  shouldForwardProp: (prop) => !PROP_GAYA.includes(prop),
})(({ theme, radius, nivel, aktif, sempit, adaHref }) => ({
  whiteSpace: 'nowrap',
  marginBottom: '2px',
  padding: '8px 10px',
  borderRadius: `${radius}px`,
  backgroundColor: nivel > 1 ? 'transparent !important' : 'inherit',
  color:
    nivel > 1 && aktif
      ? `${theme.palette.primary.main}!important`
      : theme.palette.text.secondary,
  paddingLeft: sempit ? '10px' : nivel > 2 ? `${nivel * 15}px` : '10px',
  display: 'flex',
  alignItems: 'center',
  textDecoration: 'none',
  cursor: adaHref ? 'pointer' : 'default',
  '&:hover': {
    backgroundColor: adaHref ? theme.palette.primary.light : 'inherit',
    color: adaHref ? theme.palette.primary.main : 'inherit',
  },
  '&.Mui-selected': adaHref
    ? {
        color: nivel > 1 ? theme.palette.primary.main : theme.palette.primary.contrastText,
        backgroundColor: theme.palette.primary.main,
        paddingTop: '8px',
        paddingBottom: '8px',
        '&:hover': {
          backgroundColor: theme.palette.primary.main,
          color: nivel > 1 ? theme.palette.primary.main : theme.palette.primary.contrastText,
        },
      }
    : {},
}));

// Hanya dipakai untuk item yang punya rute, jadi `isActive` cukup menentukan kelas terpilih.
const CustomNavLink = React.forwardRef(({ className, ...props }, ref) => (
  <NavLink
    ref={ref}
    {...props}
    end
    className={({ isActive }) => `${className ?? ''} ${isActive ? 'Mui-selected' : ''}`}
  />
));
CustomNavLink.displayName = 'CustomNavLink';

const NavItem = ({ item, level, pathDirect, onClick, hideMenu }) => {
  const customizer = useSelector(pilihTampilan);
  const Icon = item.icon;
  const theme = useTheme();

  const itemIcon =
    level > 1 ? <Icon stroke={1.5} size="1rem" aria-hidden="true" /> : <Icon stroke={1.5} size="1.3rem" aria-hidden="true" />;

  const hasRoute = item.href && item.href !== '#';

  return (
    <List component="li" disablePadding key={item.id}>
      <ListItemStyled
        radius={customizer.borderRadius}
        nivel={level}
        aktif={pathDirect === item.href}
        sempit={Boolean(hideMenu)}
        adaHref={Boolean(item.href)}
        // Penanda untuk memulihkan fokus bila item ini hilang (fokusMenu.js); hanya item yang dapat difokuskan.
        data-nav-id={item.external || hasRoute ? item.id : undefined}
        // Sidebar ringkas menyembunyikan teks: nama aksesibel tetap ada.
        aria-label={hideMenu ? item.title : undefined}
        component={
          item.external
            ? 'a'
            : hasRoute
            ? CustomNavLink
            : 'div'
        }
        to={item.external || !hasRoute ? undefined : item.href}
        href={item.external ? item.href : undefined}
        disabled={item.disabled}
        target={item.external ? '_blank' : ''}
        onClick={onClick}
      >
        <ListItemIcon
          sx={{
            minWidth: '36px',
            p: '3px 0',
            color:
              level > 1 && pathDirect === item.href
                ? `${theme.palette.primary.main}!important`
                : 'inherit',
          }}
        >
          {itemIcon}
        </ListItemIcon>

        <ListItemText>
          {hideMenu ? '' : <>{item.title}</>}
          <br />
          {item.subtitle ? (
            <Typography variant="caption">{hideMenu ? '' : item.subtitle}</Typography>
          ) : (
            ''
          )}
        </ListItemText>

        {!item.chip || hideMenu ? null : (
          <Chip
            color={item.chipColor}
            variant={item.variant || 'filled'}
            size="small"
            label={item.chip}
          />
        )}
      </ListItemStyled>
    </List>
  );
};

NavItem.propTypes = {
  item: PropTypes.object,
  level: PropTypes.number,
  pathDirect: PropTypes.any,
  hideMenu: PropTypes.any,
  onClick: PropTypes.func,
};

export default NavItem;

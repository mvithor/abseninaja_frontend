import { Card } from '@mui/material';
import React from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { pilihTampilan } from '../../store/customizer/tampilanPeran.js';

const BlankCard = ({ children, className }) => {
  const customizer = useSelector(pilihTampilan);
  return (
    <Card
      sx={{ p: 0, position: 'relative' }}
      className={className}
      elevation={customizer.isCardShadow ? 9 : 0}
      variant={!customizer.isCardShadow ? 'outlined' : undefined}
    >
      {children}
    </Card>
  );
};

BlankCard.propTypes = {
  children: PropTypes.node,
};

export default BlankCard;
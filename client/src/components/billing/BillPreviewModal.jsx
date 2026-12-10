import React from 'react';
import PdfPreviewPopup from '../common/PdfPreviewPopup.jsx';

export default function BillPreviewModal(props) {
  return <PdfPreviewPopup {...props} kind="bill" />;
}

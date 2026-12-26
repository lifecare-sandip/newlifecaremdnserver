import React from 'react';
import PdfPreviewPopup from '../common/PdfPreviewPopup.jsx';

export default function BillPreviewModal({ addHeader = false, ...props }) {
  return <PdfPreviewPopup {...props} kind="bill" addHeader={addHeader} />;
}

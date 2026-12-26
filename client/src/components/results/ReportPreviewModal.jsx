import React from 'react';
import PdfPreviewPopup from '../common/PdfPreviewPopup.jsx';

export default function ReportPreviewModal({ addHeader = false, ...props }) {
  return <PdfPreviewPopup {...props} kind="report" addHeader={addHeader} />;
}

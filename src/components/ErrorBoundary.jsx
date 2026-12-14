import React from 'react';
import { CatalogStatus } from './CatalogStatus';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, lastKey: props.resetKey };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  static getDerivedStateFromProps(props, state) {
    if (props.resetKey !== state.lastKey) {
      return { hasError: false, lastKey: props.resetKey };
    }
    return null;
  }

  render() {
    if (this.state.hasError) {
      return (
        <CatalogStatus
          title="Ocurrió un problema al cargar esta página"
          description="Puede deberse a una actualización reciente o a un fallo de conexión."
          action={
            <button
              type="button"
              className="empty-reset-btn"
              onClick={() => window.location.reload()}
            >
              Recargar página
            </button>
          }
        />
      );
    }

    return this.props.children;
  }
}

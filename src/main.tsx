import React from 'react'
import ReactDOM from 'react-dom/client'
import { WeglotProvider } from '@weglot/translate-react/react'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <WeglotProvider>
        <App />
      </WeglotProvider>
    </ErrorBoundary>
  </React.StrictMode>,
)

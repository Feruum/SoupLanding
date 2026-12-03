import { createRoot } from 'react-dom/client'
import '@fontsource-variable/onest'
import '@fontsource-variable/jetbrains-mono'
import '../../src/soup/themes/theme-transition.css'
import './styles.css'
import './reference.css'
import './pages.css'
import './ProjectCatalogue.css'
import App from './App'
import './SiteFrame.css'
import './HomeRedesign.css'
import { LocaleProvider } from './locale'

createRoot(document.getElementById('root')!).render(
  <LocaleProvider>
    <App />
  </LocaleProvider>,
)

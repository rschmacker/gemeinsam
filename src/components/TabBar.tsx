import { Link, NavLink } from 'react-router'
import Icon from '../icons'

export default function TabBar() {
  return (
    <nav className="tabbar" aria-label="Bereiche">
      <NavLink to="/" end>
        <Icon name="sun" size={22} />
        Heute
      </NavLink>
      <NavLink to="/aufgaben">
        <Icon name="list" size={22} />
        Aufgaben
      </NavLink>
      <Link className="add" to="/neu" aria-label="Neue Aufgabe">
        <Icon name="plus" size={26} />
      </Link>
      <NavLink to="/erledigt">
        <Icon name="check" size={22} />
        Erledigt
      </NavLink>
      <NavLink to="/einstellungen">
        <Icon name="settings" size={22} />
        Mehr
      </NavLink>
    </nav>
  )
}

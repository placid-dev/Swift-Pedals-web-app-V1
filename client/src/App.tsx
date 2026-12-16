import { Route, Switch } from "wouter";
import Protected from "./_core/Protected";
import Home from "./pages/Home";
import Fleet from "./pages/Fleet";
import Dashboard from "./pages/Dashboard";
import Bikes from "./pages/Bikes";
import Rentals from "./pages/Rentals";
import Requests from "./pages/Requests";
import Login from "./pages/Login";
import Signup from "./pages/Signup";

// Two halves in one app, sharing one database:
//   /            the PUBLIC shop site — no login, riders book as guests
//   /bikes       the public live fleet
//   /admin       the shop's dashboard (login required)
//   /admin/bikes, /admin/rentals, /admin/requests
//
// The public pages are the default so a visitor who lands on the app's address
// sees the shop, not a login form.
export default function App() {
  return (
    <Switch>
      {/* ── Public ─────────────────────────────────────────────────────── */}
      <Route path="/bikes" component={Fleet} />
      <Route path="/" component={Home} />

      {/* ── Shop admin (login required) ────────────────────────────────── */}
      <Route path="/login" component={Login} />
      <Route path="/signup" component={Signup} />
      <Route path="/admin/requests">
        <Protected>
          <Requests />
        </Protected>
      </Route>
      <Route path="/admin/bikes">
        <Protected>
          <Bikes />
        </Protected>
      </Route>
      <Route path="/admin/rentals">
        <Protected>
          <Rentals />
        </Protected>
      </Route>
      <Route path="/admin">
        <Protected>
          <Dashboard />
        </Protected>
      </Route>

      <Route>{() => <div className="p-8">Not found</div>}</Route>
    </Switch>
  );
}

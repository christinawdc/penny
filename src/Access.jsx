import React, { useState, useEffect } from "react";
import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  UserRound,
  Play,
  ShieldCheck,
  Flag,
} from "lucide-react";
import "./access.css";

// Procedural contour ridges stay sharp across desktop and tablet sizes.
function Horizon() {
  const ridge = (x, n) =>
    [365, 422, 512, 590, 670][n] +
    Math.sin(x / 99 + n * 2) * 49 +
    Math.sin(x / 45 + n) * 14 +
    Math.sin(x / 13) * 4 +
    Math.sin(x * 0.51 + n) * 2 -
    x * 0.14;
  return (
    <svg
      className="landscape"
      viewBox="0 0 720 710"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#0b463a" />
          <stop offset=".41" stopColor="#6db298" />
          <stop offset=".67" stopColor="#ffdb91" />
        </linearGradient>
        <radialGradient id="glow">
          <stop stopColor="#ffe4a0" stopOpacity=".92" />
          <stop offset="1" stopColor="#ffeab4" stopOpacity="0" />
        </radialGradient>
        <filter id="grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".72"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <path
          id="fir"
          d="M0 0 -5 14 -2 12 -8 23 -4 21 -11 34 -5 31 -13 44 -2 42 -2 49 2 49 2 42 13 44 5 31 11 34 4 21 8 23 2 12 5 14Z"
        />
      </defs>
      <path fill="url(#sky)" d="M0 0h720v710H0Z" />
      <circle cx="494" cy="238" r="222" fill="url(#glow)" />
      {[105, 151, 198].map((r) => (
        <circle
          key={r}
          cx="494"
          cy="238"
          r={r}
          fill="none"
          stroke="#fff4cb"
          opacity=".28"
        />
      ))}
      <circle cx="494" cy="238" r="67" fill="#fff1b1" />
      {["#87b598", "#5a9c82", "#327c68", "#145644", "#083c33"].map(
        (fill, n) => (
          <g key={n} fill={fill}>
            <path
              d={
                "M0 715 " +
                Array.from(
                  { length: 361 },
                  (_, i) => "L" + i * 2 + " " + ridge(i * 2, n),
                ).join(" ") +
                " L720 715Z"
              }
            />
            {n > 1 &&
              Array.from({ length: 210 }, (_, i) => {
                let x = i * 3.5;
                let scale =
                  (n - 1) *
                  (0.05 + 0.19 * Math.sin(i * 3.75) ** 2) *
                  (1 + Math.sin(i * 0.21) * 0.52);
                return (
                  <use
                    key={i}
                    href="#fir"
                    transform={
                      "translate(" +
                      x +
                      " " +
                      (ridge(x, n) - 38 * scale) +
                      ") scale(" +
                      scale +
                      ")"
                    }
                  />
                );
              })}
          </g>
        ),
      )}
      <path
        d="M-20 582 Q130 445 253 472 T496 413 Q535 390 615 288"
        fill="none"
        stroke="#fff8cd"
        strokeWidth="2"
        strokeDasharray="6 8"
      />
      {[
        [95, 506],
        [253, 472],
        [496, 413],
        [615, 288],
      ].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="13" fill="#f8ffe0" opacity=".23" />
          <circle cx={x} cy={y} r="6" fill="#fff9ce" />
        </g>
      ))}
      <path
        d="M615 289v-42l36 10-36 12"
        fill="#ffd078"
        stroke="#fff2c5"
        strokeWidth="2"
      />
      <rect width="720" height="710" filter="url(#grain)" opacity=".075" />
    </svg>
  );
}
export default function Access({ api, act, reload, Brand, busy }) {
  const [reg, set] = useState(false),
    [show, reveal] = useState(false),
    [access, options] = useState({});
  useEffect(() => {
    api("access")
      .then(options)
      .catch(() => options({ register: true }));
  }, []);
  function login(action, values) {
    act(async () => {
      await api("auth/" + action, values);
      localStorage.setItem("fintwin-session", String(Date.now()));
      await reload(action === "register" ? 9 : 0);
    });
  }
  return (
    <div className="portal">
      <div className="vista" role="region" aria-label="About FinTwin">
        <Horizon />
        <Brand />
        <div className="intro">
          <h2>
            See where your
            <br />
            money can take you.
          </h2>
          <p>
            Track your spending, set goals and explore financial decisions
            before you make them.
          </p>
        </div>
      </div>
      <main className="entry">
        <div className="loginForm">
          <div className="mobileBrand">
            <Brand />
          </div>
          <h1>{reg ? "Create your account" : "Welcome back"}</h1>
          <p>
            {reg
              ? "Start with a private financial workspace."
              : "Sign in to your FinTwin account."}
          </p>
          <form
            key={String(reg)}
            onSubmit={(e) => {
              e.preventDefault();
              let data = Object.fromEntries(new FormData(e.target));
              login(reg ? "register" : "login", { ...data, consent: reg });
            }}
          >
            {reg && (
              <label>
                Full name
                <div className="inputIcon">
                  <UserRound />
                  <input
                    type="text"
                    autoComplete="name"
                    name="name"
                    placeholder="Your name"
                    required
                    maxLength={80}
                  />
                </div>
              </label>
            )}
            <label>
              Email address
              <div className="inputIcon">
                <Mail />
                <input
                  type="email"
                  autoComplete="username"
                  name="email"
                  placeholder="you@example.com"
                  required
                  maxLength={254}
                />
              </div>
            </label>
            <div className="passWrap">
              <label>
                Password
                <div className="inputIcon">
                  <LockKeyhole />
                  <input
                    name="password"
                    type={show ? "text" : "password"}
                    required
                    minLength={10}
                    maxLength={256}
                    autoComplete={reg ? "new-password" : "current-password"}
                    placeholder={
                      reg ? "At least 10 characters" : "Enter your password"
                    }
                  />
                </div>
              </label>
              <button
                type="button"
                aria-label={show ? "Hide password" : "Show password"}
                className="reveal"
                onClick={() => reveal(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {reg && (
              <label className="agree">
                <input type="checkbox" required />I agree to local storage,
                financial analysis and decision history. I can turn analysis off
                in Privacy.
              </label>
            )}
            <button disabled={busy} className="primary">
              {reg ? "Create account" : "Sign in"} <ArrowRight size={18} />
            </button>
          </form>
          {access.register && (
            <div className="switch">
              {reg ? "Already registered?" : "New to FinTwin?"}{" "}
              <button
                className="link"
                onClick={() => {
                  set(!reg);
                  reveal(false);
                }}
              >
                {reg ? "Sign in" : "Create account"}
              </button>
            </div>
          )}
          {!reg && access.demo && (
            <>
              <div className="or">or</div>
              <button
                disabled={busy}
                className="btn explore"
                onClick={() => login("demo", {})}
              >
                <Play size={16} />
                Explore demo
              </button>
            </>
          )}
          <div className="privacyLine">
            <ShieldCheck size={16} /> Financial records encrypted at rest
          </div>
        </div>
      </main>
    </div>
  );
}

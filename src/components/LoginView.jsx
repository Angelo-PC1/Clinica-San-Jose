import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  HeartPulse,
  Stethoscope,
  ShieldCheck,
  UserCog,
  Wrench
} from 'lucide-react';
import { DEMO_USERS } from '../data/seedData';

const ROLE_ICONS = {
  'Usuario clínico': Stethoscope,
  'Técnico de soporte': Wrench,
  'Administrador TI': ShieldCheck,
  'Jefe de TI': UserCog
};

const FRIENDLY_ROLE_DESC = {
  'Usuario clínico': 'Médicos, enfermería y admisión',
  'Técnico de soporte': 'Atención de soporte técnico',
  'Administrador TI': 'Gestión de cuentas y permisos',
  'Jefe de TI': 'Supervisión y reportes'
};

export default function LoginView({ onLogin }) {
  const [role, setRole] = useState('Usuario clínico');
  const [email, setEmail] = useState('usuario@clinicademo.com');
  const [password, setPassword] = useState('Demo123!');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const selectProfile = (profileRole) => {
    const found = DEMO_USERS.find((u) => u.role === profileRole);
    setRole(profileRole);
    if (found) setEmail(found.email);
    setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const matched = DEMO_USERS.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.role === role
    );
    if (!matched || password !== 'Demo123!') {
      setError('Correo o contraseña incorrectos. Clave de prueba: Demo123!');
      return;
    }
    setError('');
    onLogin(matched);
  };

  return (
    <div className="login-page">
      <div className="login-art">
        <div className="login-brand">
          <div className="brand-mark" aria-hidden="true">
            <HeartPulse size={22} />
          </div>
          <div>
            <b>CLÍNICA SAN JOSÉ</b>
            <small>MESA DE AYUDA</small>
          </div>
        </div>

        <div className="art-copy">
          <h1>
            Soporte rápido para que te enfoques en <em>tus pacientes.</em>
          </h1>
          <p>
            Reporta cualquier problema con tu equipo o con las Historias Clínicas en segundos y recibe ayuda sin
            complicaciones.
          </p>

          <div className="art-highlights">
            <div className="art-highlight-item">
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>Atención prioritaria en consultorios y emergencia</span>
            </div>
            <div className="art-highlight-item">
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>Solicitud sencilla de usuarios y contraseñas</span>
            </div>
            <div className="art-highlight-item">
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>Seguimiento claro en todo momento</span>
            </div>
          </div>
        </div>

        <div className="art-orb orb1" aria-hidden="true" />
        <div className="art-orb orb2" aria-hidden="true" />
      </div>

      <div className="login-panel">
        <div className="login-form">
          <div className="mobile-login-logo">
            <div className="brand-mark" aria-hidden="true">
              <HeartPulse size={20} />
            </div>
            <div>
              <b>CLÍNICA SAN JOSÉ</b>
              <small>MESA DE AYUDA</small>
            </div>
          </div>

          <h2>Bienvenido</h2>
          <p className="muted">Elige cómo deseas ingresar:</p>

          <div className="role-selector-grid" role="group" aria-label="Elige tu perfil de usuario">
            {DEMO_USERS.map((u) => {
              const active = u.role === role;
              const Icon = ROLE_ICONS[u.role] || Stethoscope;
              const label = u.role === 'Usuario clínico' ? 'Personal Médico / Clínico' : u.role;
              return (
                <button
                  key={u.role}
                  type="button"
                  className={`role-chip ${active ? 'active' : ''}`}
                  onClick={() => selectProfile(u.role)}
                  aria-pressed={active}
                >
                  <div className="role-chip-top">
                    <Icon size={16} aria-hidden="true" />
                    <b>{label}</b>
                  </div>
                  <span>{FRIENDLY_ROLE_DESC[u.role]}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} method="post" action="#login" noValidate>
            <div className="field">
              <label htmlFor="login-email">Correo</label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                enterKeyHint="next"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">Contraseña</label>
              <div className="password-wrap">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  enterKeyHint="done"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="pwd-toggle"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="form-error-banner" role="alert">
                {error}
              </div>
            )}

            <button className="primary-btn full login-submit" type="submit">
              Ingresar
            </button>
          </form>

          <p className="demo-simple-hint">
            Clave de demostración: <code>Demo123!</code>
          </p>
        </div>
      </div>
    </div>
  );
}

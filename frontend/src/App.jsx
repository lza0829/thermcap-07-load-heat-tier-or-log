import React from "react";
import { NavLink, Route, Routes } from "react-router-dom";
import Probe from "./pages/Probe";
import Tier from "./pages/Tier";
import Admit from "./pages/Admit";
import Load from "./pages/Load";
import Cool from "./pages/Cool";
import Budget from "./pages/Budget";
import Board from "./pages/Board";
import Rules from "./pages/Rules";
import Trail from "./pages/Trail";
import Half from "./pages/Half";
import Verify from "./pages/Verify";
import Force from "./pages/Force";

// 题面页序：负载加压、探温、档位、许写、烫迹 居前；其余页殿后。
const links = [
  ["/load", "负载", false],
  ["/", "探温", true],
  ["/tier", "档位", false],
  ["/admit", "许写", false],
  ["/trail", "烫迹", false],
  ["/cool", "冷却", false],
  ["/budget", "预算", false],
  ["/board", "板芯", false],
  ["/rules", "温规", false],
  ["/half", "半烫", false],
  ["/verify", "烫核", false],
  ["/force", "急冷", false],
];

export default function App() {
  return (
    <div className="shell">
      <header className="brand">
        <div className="brand-mark">烫</div>
        <div>
          <div className="brand-name">烫限匣</div>
          <div className="brand-sub">
            芯片发烫就降档限写，凉了再恢复。本题记号「负载计数对探温」：负载册7 四格同窗，
            计数与探温分叉一次只听一种，回执、档名、烫迹、烫核同刷对拍。
          </div>
        </div>
      </header>
      <nav className="topnav" data-testid="topnav">
        {links.map(([to, label, end]) => (
          <NavLink
            key={to + label}
            to={to}
            end={end}
            className={({ isActive }) => (isActive ? "on" : "")}
            data-testid={`nav-${label}`}
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <main className="stage">
        <Routes>
            <Route path="/" element={<Probe />} />
            <Route path="/tier" element={<Tier />} />
            <Route path="/admit" element={<Admit />} />
            <Route path="/load" element={<Load />} />
            <Route path="/cool" element={<Cool />} />
            <Route path="/budget" element={<Budget />} />
            <Route path="/board" element={<Board />} />
            <Route path="/rules" element={<Rules />} />
            <Route path="/trail" element={<Trail />} />
            <Route path="/half" element={<Half />} />
            <Route path="/verify" element={<Verify />} />
            <Route path="/force" element={<Force />} />
        </Routes>
      </main>
    </div>
  );
}

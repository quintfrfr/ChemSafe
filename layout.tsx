'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { BBSReport, SimSpeed } from '@/lib/types';
import { LOCATIONS, OBSERVER_NAMES, SAFE_SCENARIOS, UNSAFE_SCENARIOS } from '@/lib/mockData';
import { computeTrainingPriorities } from '@/lib/algorithm';
import Header from '@/components/Header';
import StatCards from '@/components/StatCards';
import LiveFeed from '@/components/LiveFeed';
import Leaderboard from '@/components/Leaderboard';
import SimulationControls from '@/components/SimulationControls';
import SummaryCharts from '@/components/SummaryCharts';
import TrainingPanel from '@/components/TrainingPanel';

function generateReport(): BBSReport {
  const isSafe = Math.random() > 0.38;
  const scenarios = isSafe ? SAFE_SCENARIOS : UNSAFE_SCENARIOS;
  const scenario = scenarios[Math.floor(Math.random() * scenarios.length)];
  const location = LOCATIONS[Math.floor(Math.random() * LOCATIONS.length)];
  const observerName = OBSERVER_NAMES[Math.floor(Math.random() * OBSERVER_NAMES.length)];
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date(),
    observerName,
    location,
    activity: scenario.activity,
    type: isSafe ? 'Safe' : 'Unsafe',
    category: scenario.category,
    description: scenario.description,
    pointsAwarded: isSafe ? 10 : (Math.random() > 0.5 ? 0 : -5),
  };
}

function generateBatch(count = 30): BBSReport[] {
  const now = Date.now();
  return Array.from({ length: count }, (_, i) => {
    const r = generateReport();
    r.timestamp = new Date(now - (count - i) * 8000);
    return r;
  });
}

export default function Home() {
  const [reports, setReports] = useState<BBSReport[]>([]);
  const [userPoints, setUserPoints] = useState(150);
  const [isRunning, setIsRunning] = useState(false);
  const [speed, setSpeed] = useState<SimSpeed>(3000);
  const [showSummary, setShowSummary] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);

  const addReport = useCallback((report: BBSReport) => {
    setReports(prev => [report, ...prev]);
    if (report.type === 'Safe') {
      setUserPoints(prev => prev + 10);
    }
  }, []);

  const scheduleNext = useCallback(() => {
    if (speed === 'instant') return;
    const delay = speed + Math.random() * 500 - 250;
    intervalRef.current = setTimeout(() => {
      addReport(generateReport());
      scheduleNext();
    }, delay);
  }, [speed, addReport]);

  const startSimulation = useCallback(() => {
    if (speed === 'instant') {
      const batch = generateBatch(30);
      setReports(prev => [...batch, ...prev]);
      const safeCount = batch.filter(r => r.type === 'Safe').length;
      setUserPoints(prev => prev + safeCount * 10);
      setShowSummary(true);
      return;
    }
    setIsRunning(true);
    setShowSummary(false);
  }, [speed]);

  const stopSimulation = useCallback(() => {
    setIsRunning(false);
    if (intervalRef.current) clearTimeout(intervalRef.current);
    setShowSummary(true);
    setTimeout(() => summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
  }, []);

  const resetAll = useCallback(() => {
    setIsRunning(false);
    if (intervalRef.current) clearTimeout(intervalRef.current);
    setReports([]);
    setUserPoints(150);
    setShowSummary(false);
  }, []);

  const handleToggle = useCallback(() => {
    if (isRunning) {
      stopSimulation();
    } else {
      startSimulation();
    }
  }, [isRunning, startSimulation, stopSimulation]);

  useEffect(() => {
    if (isRunning) {
      scheduleNext();
    } else {
      if (intervalRef.current) clearTimeout(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearTimeout(intervalRef.current); };
  }, [isRunning, scheduleNext]);

  const priorities = showSummary ? computeTrainingPriorities(reports) : [];

  return (
    <div className="min-h-screen" style={{ background: 'var(--surface)' }}>
      <Header userPoints={userPoints} />

      <main className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Stats Row */}
        <StatCards reports={reports} />

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Live Feed - takes 2 cols */}
          <div className="lg:col-span-2">
            <LiveFeed reports={reports} isRunning={isRunning} />
          </div>

          {/* Right sidebar */}
          <div className="space-y-4">
            <SimulationControls
              isRunning={isRunning}
              speed={speed}
              onToggle={handleToggle}
              onReset={resetAll}
              onSpeedChange={setSpeed}
              reportCount={reports.length}
            />
            <Leaderboard reports={reports} userPoints={userPoints} />
          </div>
        </div>

        {/* Post-simulation summary */}
        {showSummary && reports.length > 0 && (
          <div ref={summaryRef} className="space-y-8 pt-4">
            <SummaryCharts reports={reports} />
            <TrainingPanel priorities={priorities} />
          </div>
        )}
      </main>
    </div>
  );
}

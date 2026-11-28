"use client";

import { useState } from "react";
import { StoreProvider, useStore } from "@/lib/store";
import HomeScreen from "@/components/screens/HomeScreen";
import ReviewScreen from "@/components/screens/ReviewScreen";
import PeopleScreen from "@/components/screens/PeopleScreen";
import AssignScreen from "@/components/screens/AssignScreen";
import ResultScreen from "@/components/screens/ResultScreen";
import Splash from "@/components/Splash";

function Screens() {
  const { ready, bill } = useStore();
  if (!ready) return null;
  const step = bill?.step ?? "home";
  return (
    // opacity-only: a transform animation here would trap position:fixed children
    <div key={step} className="animate-fade">
      {step === "home" && <HomeScreen />}
      {step === "review" && <ReviewScreen />}
      {step === "people" && <PeopleScreen />}
      {step === "assign" && <AssignScreen />}
      {step === "result" && <ResultScreen />}
    </div>
  );
}

/** soft moving colour blobs behind everything */
function Aurora() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <div className="absolute -top-24 -left-20 h-80 w-80 animate-aurora rounded-full bg-[#FFB59A] opacity-50 blur-3xl" />
      <div className="absolute top-1/3 -right-24 h-72 w-72 animate-aurora rounded-full bg-[#FFE07A] opacity-40 blur-3xl [animation-delay:-6s]" />
      <div className="absolute -bottom-24 left-1/4 h-80 w-80 animate-aurora rounded-full bg-[#C9B5FF] opacity-40 blur-3xl [animation-delay:-12s]" />
      {/* faint dot grid */}
      <div className="absolute inset-0 bg-[radial-gradient(rgb(35_28_24/0.07)_1px,transparent_1px)] [background-size:18px_18px]" />
    </div>
  );
}

/** Phone-only app: one column, never a desktop layout. */
export default function Page() {
  // home mounts only after the splash has fully finished, then fades in
  const [splashDone, setSplashDone] = useState(false);
  return (
    <StoreProvider>
      {!splashDone && <Splash onDone={() => setSplashDone(true)} />}
      <Aurora />
      <main className="relative mx-auto min-h-dvh w-full max-w-[480px]">
        {splashDone && <Screens />}
      </main>
    </StoreProvider>
  );
}

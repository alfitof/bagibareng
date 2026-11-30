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

/** warm light behind everything: peach, butter and lilac glows */
function Aurora() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
<div className="absolute -top-32 -right-28 h-[24rem] w-[24rem] animate-aurora rounded-full bg-[#FFB896] opacity-60 blur-[80px]" />
      <div className="absolute top-[38%] -left-36 h-[22rem] w-[22rem] animate-aurora rounded-full bg-[#FFD98A] opacity-50 blur-[90px] [animation-delay:-8s]" />
      <div className="absolute -bottom-32 right-[-10%] h-[22rem] w-[22rem] animate-aurora rounded-full bg-[#CDBDF5] opacity-45 blur-[90px] [animation-delay:-16s]" />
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

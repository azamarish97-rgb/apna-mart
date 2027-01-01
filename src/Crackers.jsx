
import { useEffect, useRef } from "react";

const BURSTS = [
    { top: "12%", left: "18%", color: "#ef4444", delay: 0 },
    { top: "22%", left: "80%", color: "#8b5cf6", delay: 900 },
    { top: "45%", left: "45%", color: "#f59e0b", delay: 1700 },
    { top: "62%", left: "12%", color: "#06b6d4", delay: 500 },
    { top: "70%", left: "85%", color: "#ec4899", delay: 2100 },
    { top: "88%", left: "40%", color: "#22c55e", delay: 1300 },
];

const SPARKS = 14;

function Crackers({ isScrolled }) {
    const boxRef = useRef(null);

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        const sparks = boxRef.current?.querySelectorAll("[data-spark]");
        if (!sparks) return;

        const animations = [...sparks].map((spark) =>
            spark.animate(
                [
                    { transform: "translateX(0) scale(1)", opacity: 0, offset: 0 },
                    { opacity: 0.9, offset: 0.05 },
                    { transform: "translateX(70px) scale(0.3)", opacity: 0, offset: 0.5 },
                    { transform: "translateX(70px) scale(0.3)", opacity: 0, offset: 1 },
                ],
                {
                    duration: 2600,
                    delay: Number(spark.dataset.delay),
                    iterations: Infinity,
                    easing: "ease-out",
                }
            )
        );

        return () => animations.forEach((animation) => animation.cancel());
    }, []);

    return (
        <div
            ref={boxRef}
            aria-hidden="true"
            className="absolute inset-0 z-20 overflow-hidden pointer-events-none"
            style={{
                opacity: 1,
                transition: "all 300ms ease",
            }}
        >
            {BURSTS.map((burst) => (
                <div
                    key={burst.color}
                    className="absolute"
                    style={{
                        top: burst.top,
                        left: burst.left,
                    }}
                >
                    {Array.from({ length: SPARKS }, (_, i) => (
                        <span
                            key={i}
                            className="absolute left-0 top-0 origin-left"
                            style={{
                                transform: `rotate(${(360 / SPARKS) * i}deg)`,
                            }}
                        >
                            <span
                                data-spark
                                data-delay={burst.delay}
                                className="block h-1 w-3 rounded-full opacity-0"
                                style={{ backgroundColor: burst.color }}
                            />
                        </span>
                    ))}
                </div>
            ))}
        </div>
    );
}

export default Crackers;

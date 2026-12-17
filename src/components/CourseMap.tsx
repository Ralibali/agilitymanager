import { useId } from "react";
import type { Course } from "@/lib/course";
import { buildCoursePath, toSvgPathD } from "@/features/course-planner-v2/pathSampling";
import { ObstacleGlyph } from "./ObstacleGlyph";

interface CourseMapProps {
  course: Course;
  variant?: "light" | "dark";
  showLine?: boolean;
  showNumbers?: boolean;
  animate?: boolean;
  landscape?: boolean;
  activeNumber?: number;
  className?: string;
}

/**
 * Statisk bankarta (SVG) — används i hero, banbibliotek och som förhandsvisning.
 */
export function CourseMap({
  course,
  variant = "light",
  showLine = true,
  showNumbers = true,
  animate = false,
  landscape = false,
  activeNumber,
  className = "",
}: CourseMapProps) {
  const [fieldWidth, fieldHeight] = course.field;
  const turn = landscape && fieldHeight > fieldWidth;
  const [w, h] = turn ? [fieldHeight, fieldWidth] : course.field;
  // Rotate only this view. The planner always receives the original template coordinates.
  const fieldTransform = turn ? `translate(${fieldHeight} 0) rotate(90)` : undefined;
  const uidP = useId().replace(/:/g, "");
  const pathId = `runline-${uidP}`;
  const dark = variant === "dark";
  const walkthrough = activeNumber !== undefined;
  const lineColor = dark ? "#FFDA43" : "#123E36";
  const stroke = dark ? "#F6F5F0" : "#080808";
  // Samma hundlinje som i banplaneraren — genom hindren, i nummerordning.
  const d = toSvgPathD(buildCoursePath({ obstacles: course.obstacles }));

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={className}
      role="img"
      aria-label={`Bankarta: ${course.name}`}
      preserveAspectRatio="xMidYMid meet"
    >
      {/* plan + metergrid */}
      <rect x="0" y="0" width={w} height={h} fill={dark ? "#123E36" : walkthrough ? "#f8faf4" : "#F8F8F8"} />
      {Array.from({ length: Math.floor(w) + 1 }).map((_, i) => (
        <line key={`v${i}`} x1={i} y1="0" x2={i} y2={h} stroke={stroke} strokeOpacity={dark ? 0.10 : 0.07} strokeWidth={i % 5 === 0 ? 0.06 : 0.028} />
      ))}
      {Array.from({ length: Math.floor(h) + 1 }).map((_, i) => (
        <line key={`h${i}`} x1="0" y1={i} x2={w} y2={i} stroke={stroke} strokeOpacity={dark ? 0.10 : 0.07} strokeWidth={i % 5 === 0 ? 0.06 : 0.028} />
      ))}
      <rect x="0.18" y="0.18" width={w - 0.36} height={h - 0.36} fill="none" stroke={stroke} strokeOpacity={0.55} strokeWidth={0.12} />

      <g transform={fieldTransform}>
        {/* banlinje */}
        {showLine && d && (
          <>
            <path
              id={pathId}
              d={d}
              fill="none"
              stroke={lineColor}
              strokeWidth={0.22}
              strokeDasharray="0.65 0.5"
              strokeLinecap="round"
              opacity={0.9}
              style={
                animate
                  ? { strokeDasharray: 1400, strokeDashoffset: 1400, animation: "dash-run 4.5s cubic-bezier(0.45,0,0.3,1) 0.9s forwards" }
                  : undefined
              }
            />
            {animate && (
              <circle r="0.55" fill="#FFDA43" stroke={dark ? "#123E36" : "#F8F8F8"} strokeWidth="0.16">
                <animateMotion dur="9s" repeatCount="indefinite" rotate="auto">
                  <mpath href={`#${pathId}`} />
                </animateMotion>
              </circle>
            )}
          </>
        )}

        {/* hinder */}
        {course.obstacles.map((ob) => (
          <g key={ob.id} transform={`translate(${ob.x} ${ob.y}) rotate(${ob.rotation})`}>
            {activeNumber !== undefined && activeNumber === ob.number && (
              <circle r="1.65" fill="#ffda43" fillOpacity="0.65" stroke="#123e36" strokeWidth="0.2" />
            )}
            <ObstacleGlyph type={ob.type} stroke={stroke} sw={0.09} curveDeg={ob.curveDeg} curveSide={ob.curveSide} lengthM={ob.lengthM} />
            {showNumbers && ob.number != null && (
              <g transform={`rotate(${-ob.rotation - (turn ? 90 : 0)}) scale(${walkthrough ? 1.43 : 1})`}>
                <circle cx="1.05" cy="-1.05" r="0.62" fill={dark ? "#FFDA43" : "#080808"} />
                <text
                  x="1.05"
                  y="-0.78"
                  textAnchor="middle"
                  fontSize="0.78"
                  fontWeight="800"
                  fill={dark ? "#080808" : "#F6F5F0"}
                  fontFamily="Roboto, sans-serif"
                >
                  {ob.number}
                </text>
              </g>
            )}
          </g>
        ))}
      </g>

      {/* måttstock */}
      <g fontFamily="Roboto, sans-serif" fill={stroke} opacity={0.5}>
        <text x={0.7} y={h - 0.7} fontSize="0.9" fontWeight="600">
          {fieldWidth} × {fieldHeight} m
        </text>
      </g>
    </svg>
  );
}

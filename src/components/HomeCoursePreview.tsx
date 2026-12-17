import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { getObstacleDefV2 } from "@/features/course-planner-v2/config";
import { COURSE_BANK } from "@/features/course-planner-v2/courseBank";
import { courseFromBankEntry, type Course, type PlacedObstacle } from "@/lib/course";
import { CourseMap } from "./CourseMap";

const featuredKeys = ["sv_hopp_2_teknik_01", "sv_agility_1_balans_01", "hoopers_1_basic"];
const courses = featuredKeys.map((key) => {
  const entry = COURSE_BANK.find((item) => item.key === key);
  if (!entry) throw new Error(`Banbiblioteket saknar ${key}`);
  return courseFromBankEntry(entry);
});

function CourseWalkthrough({ course }: { course: Course }) {
  const [step, setStep] = useState(0);
  const passages = course.obstacles.filter((obstacle): obstacle is PlacedObstacle & { number: number } => obstacle.number != null)
    .sort((a, b) => a.number - b.number);
  const current = passages[step];
  return <>
    <div className="home-map-canvas">
      <CourseMap course={course} landscape activeNumber={current?.number} className="home-map-svg" />
    </div>
    {current && <div className="home-walk" role="group" aria-label="Gå banan hinder för hinder">
      <button type="button" aria-label="Föregående hinder" disabled={step === 0} onClick={() => setStep(step - 1)}><ChevronLeft /></button>
      <p aria-live="polite" aria-atomic="true"><span>Hinder {step + 1} av {passages.length}</span><strong>{getObstacleDefV2(current.type)?.label}</strong></p>
      <button type="button" aria-label="Nästa hinder" disabled={step === passages.length - 1} onClick={() => setStep(step + 1)}><ChevronRight /></button>
    </div>}
  </>;
}

export function HomeCoursePreview() {
  const [course, setCourse] = useState(courses[0]);
  const options = courses.filter((item) => item.sport === course.sport);
  return <section className="home-planner" aria-label="Prova en träningsbana">
    <div className="home-planner-top">
      <div className="home-sports" role="group" aria-label="Välj gren">
        {(["agility", "hoopers"] as const).map((sport) => <button key={sport} type="button" aria-pressed={course.sport === sport}
          onClick={() => { if (course.sport !== sport) setCourse(courses.find((item) => item.sport === sport)!); }}>
          {sport === "agility" ? "Agility" : "Hoopers"}
        </button>)}
      </div>
      <Link to="/banor" className="home-text-link">Banbibliotek <ChevronRight size={15} aria-hidden="true" /></Link>
    </div>
    <div className="home-exercises" role="group" aria-label="Välj övning">
      {options.map((item) => <button type="button" key={item.slug} aria-pressed={course.slug === item.slug}
        onClick={() => setCourse(item)}>{item.name.split(" — ").pop()}</button>)}
    </div>
    <CourseWalkthrough key={course.slug} course={course} />
    <div className="home-planner-footer">
      <div><h2>{course.name}</h2><p>{course.field.join(" × ")} m · {course.obstacles.filter((item) => item.number != null).length} hinder</p></div>
      <Link className="home-button home-button-yellow" to={"/banplanerare?template=" + course.slug}>Öppna i planeraren <ArrowRight size={17} aria-hidden="true" /></Link>
    </div>
  </section>;
}

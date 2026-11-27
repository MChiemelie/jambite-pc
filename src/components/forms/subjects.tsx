"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AppButton,
  Pill,
  SubjectCheckbox,
  SurfaceCard,
} from "@/components/jambite/ui";
import { useUser } from "@/contexts";
import { subjectMap, subjects } from "@/data/subjects";
import { useRouter } from "@/libraries/next-compat";
import {
  usePracticeActions,
  useSelectedDuration,
  useSelectedSubjects,
} from "@/stores/practice";

const ENGLISH = subjects[0];

export default function SelectSubjects() {
  const router = useRouter();
  const selectedSubjects = useSelectedSubjects();
  const selectedDuration = useSelectedDuration();
  const {
    setSelectedSubjects,
    setSelectedDuration,
    setSelectedSubjectsParameters,
  } = usePracticeActions();
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { user } = useUser();

  useEffect(() => {
    if (user) {
      const mapped = (user.subjects || [])
        .map((param: string) => {
          let label = subjects.find((name) => subjectMap[name] === param);
          if (!label) {
            label = subjects.find(
              (name) => name.toLowerCase() === param.toLowerCase(),
            );
          }
          if (
            !label &&
            (param.toLowerCase() === "english" ||
              param.toLowerCase() === "use of english")
          ) {
            label = ENGLISH;
          }
          return label ?? null;
        })
        .filter(Boolean)
        .filter((label: string) => label !== ENGLISH);

      if (mapped.length > 0) {
        setSelectedSubjects(mapped as string[]);
      }
    }
  }, [user, setSelectedSubjects]);

  const handleCheckboxChange = (subject: string) => {
    if (subject === ENGLISH) return;

    const already = selectedSubjects.includes(subject);

    if (already) {
      setSelectedSubjects(selectedSubjects.filter((s) => s !== subject));
      setMessage("");
      return;
    }

    if (selectedSubjects.length < 3) {
      setSelectedSubjects([...selectedSubjects, subject]);
      setMessage("");
      return;
    }

    const msg = "You can only pick 3 subjects in addition to Use of English.";
    setMessage(msg);
    toast.warning(msg);

    window.setTimeout(() => setMessage(""), 3500);
  };

  const handleSubmit = async () => {
    setIsLoading(true);
    setMessage("");

    try {
      if (selectedSubjects.length !== 3) {
        const msg = `Pick exactly 3 subjects (you picked ${selectedSubjects.length}).`;
        setMessage(msg);
        toast.error(msg);
        setIsLoading(false);
        return;
      }

      const params = selectedSubjects.map((label) => {
        const slug = subjectMap[label];
        if (!slug) throw new Error(`Unknown subject: ${label}`);
        return slug;
      });

      if (!params.includes("english")) {
        params.unshift("english");
      }

      setSelectedSubjectsParameters(params);
      setSelectedDuration(selectedDuration);

      setIsLoading(false);
      toast.success("Starting practice session...");
      router.push("/practice");
    } catch (err) {
      console.error("SelectSubjects submit error", err);
      const msg = "Something went wrong. Try again.";
      setMessage(msg);
      toast.error(msg);
      setIsLoading(false);
    }
  };

  return (
    <SurfaceCard>
      <div className="flex w-full flex-col gap-2">
        <p
          className="text-center text-xs italic"
          style={{ color: "var(--color-muted-2)" }}
        >
          You can only take four subjects per practice. Use of English has
          already been selected for you.
        </p>

        <div className="flex flex-row flex-wrap gap-2.5">
          {subjects.map((subject) => {
            const isEnglish = subject === ENGLISH;
            const isSelected = isEnglish || selectedSubjects.includes(subject);

            return (
              <div key={subject} style={{ width: "47%" }}>
                <SubjectCheckbox
                  label={subject}
                  selected={isSelected}
                  locked={isEnglish}
                  onPress={() => handleCheckboxChange(subject)}
                />
              </div>
            );
          })}
        </div>

        {message && (
          <p
            className="text-center text-xs"
            style={{ color: "var(--color-danger-text)" }}
          >
            {message}
          </p>
        )}

        <div
          className="border-t py-4"
          style={{ borderColor: "var(--color-border)" }}
        >
          <p
            className="mb-2 text-sm font-semibold"
            style={{ color: "var(--color-foreground)" }}
          >
            Choose your practice duration
          </p>
          <div className="flex flex-wrap gap-2">
            {[120, 105, 90, 75, 60, 45, 30].map((mins) => (
              <Pill
                key={mins}
                label={`${mins} mins`}
                selected={selectedDuration === mins}
                onPress={() => setSelectedDuration(mins)}
              />
            ))}
          </div>
        </div>

        <AppButton
          loading={isLoading}
          label="Start Practice"
          disabled={isLoading || selectedSubjects.length !== 3}
          onPress={handleSubmit}
        />
      </div>
    </SurfaceCard>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { UserEditPage } from "@/components/UserEditPage";
import { FormSection } from "@/components/form/FormSection";
import { Checkbox } from "@/components/ui/checkbox";
import { useSettings } from "@/lib/settings";

/** Settings: the signed-in user's own profile + this browser's preferences. */
function SettingsPage() {
  const { showDescriptions, setShowDescriptions } = useSettings();
  return (
    <UserEditPage self>
      <FormSection title="Preferences" number={3} description="Saved in this browser right away.">
        <label htmlFor="show-descriptions" className="flex items-center gap-2 text-sm font-medium">
          <Checkbox
            id="show-descriptions"
            checked={showDescriptions}
            onCheckedChange={(checked) => setShowDescriptions(checked === true)}
          />
          Show field descriptions on forms
        </label>
      </FormSection>
    </UserEditPage>
  );
}

export const Route = createFileRoute("/_auth/settings")({
  component: SettingsPage,
});

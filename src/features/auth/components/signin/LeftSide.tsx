
import LoginHeader from "./LoginHeader";
import LoginForm, { type SignInFormProps } from "./LoginForm";
import LoginFooter from "./LoginFooter";

function LeftSide(props: SignInFormProps) {
  return (
    <div className="flex w-full max-w-[380px] flex-col gap-4">
      <LoginHeader />
      <LoginForm {...props} />
      <LoginFooter />
    </div>
  );
}

export default LeftSide;

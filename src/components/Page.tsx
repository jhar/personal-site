// The column most pages put their content in.
export default function Page({ children }: { children: React.ReactNode }) {
  return <div className="max-w-5xl pb-20 mx-auto w-[86%]">{children}</div>;
}

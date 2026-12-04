import Cover from "@/components/Cover";
import OrderForm from "@/components/OrderForm";

export default function Home() {
  return (
    <>
      <div className="cover-root"><Cover /></div>
      <OrderForm />
    </>
  );
}

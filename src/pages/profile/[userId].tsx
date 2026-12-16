import { useContext } from "react";
import Head from "next/head";
import dynamic from "next/dynamic";
import { useRouter } from "next/router";

import { AuthContext } from "@context/AuthContext";
import Navbar from "@components/navbar";
import Profile from "@components/profile";

const Login = dynamic(() => import("@components/login"), { ssr: false });

export default function ProfilePage() {
  const { isAuthenticated } = useContext(AuthContext);
  const router = useRouter();
  const userId =
    typeof router.query.userId === "string" ? router.query.userId : "";

  return (
    <>
      <Head>
        <title>Perfil · Luma</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/svg+xml" href="/luma-logo.svg" />
      </Head>
      {!isAuthenticated ? (
        <Login />
      ) : (
        <>
          <Navbar />
          <div className="app-shell">
            {userId && <Profile key={userId} userId={userId} />}
          </div>
        </>
      )}
    </>
  );
}

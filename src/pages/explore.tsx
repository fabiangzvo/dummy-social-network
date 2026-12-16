import { useContext } from "react";
import Head from "next/head";
import dynamic from "next/dynamic";

import UserHome from "@components/home";
import Navbar from "@components/navbar";
import { AuthContext } from "@context/AuthContext";

const Login = dynamic(() => import("@components/login"), { ssr: false });

export default function ExplorePage() {
  const { isAuthenticated } = useContext(AuthContext);

  return (
    <>
      <Head>
        <title>Explorar · Luma</title>
        <meta
          name="description"
          content="Explora fotos y etiquetas en Luma."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/svg+xml" href="/luma-logo.svg" />
      </Head>
      {!isAuthenticated ? (
        <Login />
      ) : (
        <>
          <Navbar />
          <div className="app-shell">
            <UserHome />
          </div>
        </>
      )}
    </>
  );
}
